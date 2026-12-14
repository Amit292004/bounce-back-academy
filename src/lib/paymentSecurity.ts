import crypto from 'crypto';

/**
 * Payment Security Utility Library
 * Provides cryptographic verification, replay-attack prevention,
 * timing-safe comparisons, and authoritative gateway validations.
 */

export interface CashfreeSignatureParams {
  rawBody: string;
  signature: string;
  timestamp: string;
  secretKey: string;
}

/**
 * Verifies the Cashfree webhook cryptographic HMAC-SHA256 signature
 * and validates that the webhook timestamp is fresh (prevents replay attacks).
 */
export function verifyCashfreeWebhookSignature({
  rawBody,
  signature,
  timestamp,
  secretKey,
}: CashfreeSignatureParams): boolean {
  if (!rawBody || !signature || !timestamp || !secretKey) {
    return false;
  }

  // 1. Replay Attack Prevention: Validate timestamp freshness (max 5 minutes window)
  const now = Date.now();
  const rawTs = Number(timestamp);
  if (isNaN(rawTs) || rawTs <= 0) {
    return false;
  }

  // Cashfree timestamp can be seconds (10 digits) or milliseconds (13 digits)
  const webhookTimeMs = rawTs < 1e11 ? rawTs * 1000 : rawTs;
  const timeDifferenceMs = Math.abs(now - webhookTimeMs);
  const MAX_ALLOWED_DRIFT_MS = 5 * 60 * 1000; // 5 minutes

  if (timeDifferenceMs > MAX_ALLOWED_DRIFT_MS) {
    return false;
  }

  // 2. Compute HMAC-SHA256 signature
  const payloadToSign = `${timestamp}${rawBody}`;
  const computedSignature = crypto
    .createHmac('sha256', secretKey)
    .update(payloadToSign)
    .digest('base64');

  // 3. Timing-Safe Comparison to eliminate side-channel timing leaks
  try {
    const providedBuffer = Buffer.from(signature, 'base64');
    const computedBuffer = Buffer.from(computedSignature, 'base64');

    if (providedBuffer.length !== computedBuffer.length) {
      // Also check if provided signature was hex-encoded
      const computedHex = crypto
        .createHmac('sha256', secretKey)
        .update(payloadToSign)
        .digest('hex');
      const providedHexBuffer = Buffer.from(signature, 'utf-8');
      const computedHexBuffer = Buffer.from(computedHex, 'utf-8');
      if (providedHexBuffer.length === computedHexBuffer.length) {
        return crypto.timingSafeEqual(providedHexBuffer, computedHexBuffer);
      }
      return false;
    }

    return crypto.timingSafeEqual(providedBuffer, computedBuffer);
  } catch {
    return false;
  }
}

/**
 * Checks whether Cashfree gateway credentials are fully configured on the server.
 * Ignores empty values and template placeholders from .env.example.
 */
export function isCashfreeConfigured(): boolean {
  const appId = process.env.CASHFREE_APP_ID?.trim() || '';
  const secretKey = process.env.CASHFREE_SECRET_KEY?.trim() || '';
  if (appId.length <= 3 || secretKey.length <= 5) {
    return false;
  }
  const placeholderPattern = /^(your_|placeholder|changeme|example|xxx)/i;
  if (placeholderPattern.test(appId) || placeholderPattern.test(secretKey)) {
    return false;
  }
  return true;
}

/**
 * Resolves the authoritative Cashfree environment ('production' | 'sandbox').
 * Respects CASHFREE_ENV when explicitly provided; otherwise infers sandbox
 * when Cashfree test credentials (TEST... / cfsk_ma_test_...) are supplied.
 */
export function getCashfreeEnvironment(): 'production' | 'sandbox' {
  const explicit = (process.env.CASHFREE_ENV || '').trim().toLowerCase();
  if (explicit === 'sandbox' || explicit === 'test') {
    return 'sandbox';
  }
  if (explicit === 'production' || explicit === 'prod') {
    return 'production';
  }

  const appId = process.env.CASHFREE_APP_ID?.trim() || '';
  const secretKey = process.env.CASHFREE_SECRET_KEY?.trim() || '';
  if (appId.toUpperCase().startsWith('TEST') || secretKey.startsWith('cfsk_ma_test_')) {
    return 'sandbox';
  }

  return 'production';
}

/**
 * Returns the authoritative Cashfree API Base URL based on environment.
 */
export function getCashfreeBaseUrl(): string {
  return getCashfreeEnvironment() === 'production'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg';
}

/**
 * Returns true if running in production mode.
 */
export function isProductionEnvironment(): boolean {
  return process.env.NODE_ENV === 'production';
}

/**
 * Determines whether test/simulated payment mode is legally allowed.
 * STRICT SECURITY INVARIANT: Simulated payments are NEVER allowed in production
 * unless explicitly authorized by an admin via ALLOW_SIMULATED_PURCHASE="true".
 */
export function isSimulationAllowed(): boolean {
  if (isProductionEnvironment()) {
    return process.env.ALLOW_SIMULATED_PURCHASE === 'true';
  }
  return true;
}

/**
 * Rounds monetary values to 2 decimal places safely.
 */
export function roundCurrency(amount: number): number {
  return Math.round((Number(amount) || 0) * 100) / 100;
}

/**
 * Normalizes a customer phone string to a valid 10-digit Indian mobile number
 * accepted by Cashfree PG API.
 */
export function normalizeCustomerPhone(rawPhone?: string | null, fallback = '9999999999'): string {
  const digits = String(rawPhone || '').replace(/[^\d]/g, '');
  if (digits.length >= 10) {
    const lastTen = digits.slice(-10);
    if (!/^0{10}$/.test(lastTen)) {
      return lastTen;
    }
  }
  return fallback;
}

/**
 * Resolves the canonical origin URL for the current request so payment
 * redirects return to the same origin where the student's session cookie lives.
 */
export function resolveAppUrl(request: Request): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host')?.split(',')[0]?.trim();

  if (host && /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(host)) {
    const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    const proto = forwardedProto === 'http' || forwardedProto === 'https'
      ? forwardedProto
      : isLocalHost
      ? 'http'
      : 'https';
    return `${proto}://${host}`;
  }

  try {
    const parsed = new URL(request.url);
    if (parsed.origin && parsed.origin !== 'null') {
      return parsed.origin;
    }
  } catch {
    // Ignore malformed request URLs and fall back to env/default
  }

  const envUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  if (envUrl) {
    return envUrl;
  }

  return 'https://bouncebackacademy.vercel.app';
}

/**
 * Builds Cashfree order_meta safely, avoiding invalid http:// notify_url values
 * during local development while preserving HTTPS webhooks in deployed environments.
 */
export function buildCashfreeOrderMeta(params: {
  appUrl: string;
  returnPath: string;
  webhookPath: string;
}): { return_url: string; notify_url?: string } {
  const base = params.appUrl.replace(/\/+$/, '');
  const returnPath = params.returnPath.startsWith('/') ? params.returnPath : `/${params.returnPath}`;
  const webhookPath = params.webhookPath.startsWith('/') ? params.webhookPath : `/${params.webhookPath}`;

  const meta: { return_url: string; notify_url?: string } = {
    return_url: `${base}${returnPath}`,
  };

  if (base.startsWith('https://')) {
    meta.notify_url = `${base}${webhookPath}`;
  } else {
    const configuredHttpsUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || '')
      .trim()
      .replace(/\/+$/, '');
    if (configuredHttpsUrl.startsWith('https://')) {
      meta.notify_url = `${configuredHttpsUrl}${webhookPath}`;
    }
  }

  return meta;
}

/**
 * Safely parses JSON from an upstream HTTP response without throwing on HTML/empty bodies.
 */
export async function safeParseResponseJson(response: Response): Promise<unknown> {
  try {
    const text = await response.text();
    if (!text) return null;
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : { raw: text };
  } catch {
    return null;
  }
}

/**
 * Summarizes Cashfree payment attempts from GET /orders/{order_id}/payments
 * to distinguish pending payments from explicit failures or user cancellations.
 */
export function summarizeCashfreePaymentAttempt(
  payments: unknown
): { status: 'SUCCESS' | 'FAILED' | 'USER_DROPPED' | 'CANCELLED' | 'PENDING'; errorMessage?: string } | null {
  if (!Array.isArray(payments) || payments.length === 0) {
    return null;
  }

  const typedPayments = payments as Array<Record<string, unknown>>;
  const getTime = (p: Record<string, unknown>) => {
    const raw = p?.payment_time || p?.payment_completion_time;
    return typeof raw === 'string' || typeof raw === 'number' ? new Date(raw).getTime() || 0 : 0;
  };
  const sorted = [...typedPayments].sort((a, b) => getTime(b) - getTime(a));

  const successAttempt = sorted.find((p) => String(p?.payment_status || '').toUpperCase() === 'SUCCESS');
  const latest = successAttempt || sorted[0];
  const rawStatus = String(latest?.payment_status || '').toUpperCase();
  const errorDetails = latest?.error_details as Record<string, unknown> | undefined;
  const errorMessage =
    (typeof errorDetails?.error_description === 'string' && errorDetails.error_description) ||
    (typeof latest?.payment_message === 'string' && latest.payment_message) ||
    undefined;

  if (rawStatus === 'SUCCESS') return { status: 'SUCCESS', errorMessage };
  if (rawStatus === 'FAILED') return { status: 'FAILED', errorMessage };
  if (rawStatus === 'USER_DROPPED') return { status: 'USER_DROPPED', errorMessage };
  if (rawStatus === 'CANCELLED') return { status: 'CANCELLED', errorMessage };
  return { status: 'PENDING', errorMessage };
}

/**
 * Returns required Cashfree PG v2023-08-01 request headers.
 */
export function getCashfreeHeaders(includeJsonContentType = false): Record<string, string> {
  const headers: Record<string, string> = {
    'x-client-id': (process.env.CASHFREE_APP_ID || '').trim(),
    'x-client-secret': (process.env.CASHFREE_SECRET_KEY || '').trim(),
    'x-api-version': '2023-08-01',
  };
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

export interface CreateCashfreeOrderInput {
  request: Request;
  orderId: string;
  amount: number;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  returnPath: string;
  webhookPath: string;
  orderNote: string;
  orderTags: Record<string, string>;
}

export type CreateCashfreeOrderResult =
  | {
      ok: true;
      orderId: string;
      paymentSessionId: string;
      environment: 'production' | 'sandbox';
      amount: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
      gatewayError?: unknown;
    };

/**
 * Creates a Cashfree PG order using canonical server-side parameters.
 */
export async function createCashfreeGatewayOrder(
  input: CreateCashfreeOrderInput
): Promise<CreateCashfreeOrderResult> {
  const roundedAmount = roundCurrency(input.amount);
  if (roundedAmount < 1) {
    return {
      ok: false,
      status: 400,
      error:
        'Minimum payable amount for online payment is ₹1.00. Please adjust your cart or apply a 100% free coupon.',
    };
  }

  const environment = getCashfreeEnvironment();
  const cashfreeBaseUrl = getCashfreeBaseUrl();
  const appUrl = resolveAppUrl(input.request);

  if (environment === 'production' && appUrl.startsWith('http://')) {
    const httpsFallback = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || '')
      .trim()
      .replace(/\/+$/, '');
    if (!httpsFallback.startsWith('https://')) {
      return {
        ok: false,
        status: 400,
        error:
          'Cashfree production mode requires an HTTPS domain (or set CASHFREE_ENV=sandbox for localhost testing).',
      };
    }
  }

  const effectiveAppUrl =
    environment === 'production' && appUrl.startsWith('http://')
      ? (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '')
      : appUrl;

  const orderMeta = buildCashfreeOrderMeta({
    appUrl: effectiveAppUrl,
    returnPath: input.returnPath,
    webhookPath: input.webhookPath,
  });

  const orderPayload = {
    order_id: input.orderId,
    order_amount: roundedAmount,
    order_currency: 'INR',
    customer_details: {
      customer_id: input.customerId.slice(0, 50),
      customer_name: input.customerName.trim().slice(0, 100) || 'Student',
      customer_email: input.customerEmail.trim().toLowerCase(),
      customer_phone: normalizeCustomerPhone(input.customerPhone),
    },
    order_meta: orderMeta,
    order_note: input.orderNote.slice(0, 100),
    order_tags: input.orderTags,
  };

  try {
    const cfResponse = await fetch(`${cashfreeBaseUrl}/orders`, {
      method: 'POST',
      headers: getCashfreeHeaders(true),
      body: JSON.stringify(orderPayload),
    });

    const rawCfData = await safeParseResponseJson(cfResponse);
    const cfData =
      rawCfData && typeof rawCfData === 'object' && !Array.isArray(rawCfData)
        ? (rawCfData as Record<string, unknown>)
        : null;
    if (cfResponse.ok && cfData?.payment_session_id) {
      return {
        ok: true,
        orderId: String(cfData.order_id || input.orderId),
        paymentSessionId: String(cfData.payment_session_id),
        environment,
        amount: roundedAmount,
      };
    }

    const gatewayMsg = typeof cfData?.message === 'string' ? cfData.message : '';
    return {
      ok: false,
      status: 502,
      error: gatewayMsg
        ? `Payment gateway rejected order creation: ${gatewayMsg}`
        : 'Payment gateway rejected order creation. Please verify details or try again.',
      gatewayError: cfData || { status: cfResponse.status },
    };
  } catch (err) {
    return {
      ok: false,
      status: 503,
      error: 'Unable to reach payment gateway. Please check your internet connection and try again.',
      gatewayError: err,
    };
  }
}

export type VerifyCashfreeOrderResult =
  | {
      ok: true;
      cfOrder: Record<string, unknown>;
    }
  | {
      ok: false;
      status: number;
      error: string;
      pending?: boolean;
      terminalFailure?: boolean;
      gatewayError?: unknown;
    };

/**
 * Verifies an order directly against Cashfree PG API (status, currency, amount, customer, and tags).
 */
export async function verifyCashfreeGatewayOrder(params: {
  orderId: string;
  expectedAmount: number;
  expectedUserId: string;
  expectedPremiumItemId?: string;
}): Promise<VerifyCashfreeOrderResult> {
  if (!isCashfreeConfigured()) {
    return {
      ok: false,
      status: 500,
      error: 'Payment gateway configuration is missing on server.',
    };
  }

  const cashfreeBaseUrl = getCashfreeBaseUrl();
  const headers = getCashfreeHeaders(false);

  let cfResponse: Response;
  try {
    cfResponse = await fetch(`${cashfreeBaseUrl}/orders/${params.orderId}`, {
      method: 'GET',
      headers,
    });
  } catch (err) {
    return {
      ok: false,
      status: 503,
      error: 'Unable to reach payment gateway to verify transaction.',
      gatewayError: err,
    };
  }

  const rawCfOrder = await safeParseResponseJson(cfResponse);
  const cfOrder =
    rawCfOrder && typeof rawCfOrder === 'object' && !Array.isArray(rawCfOrder)
      ? (rawCfOrder as Record<string, unknown>)
      : null;
  if (!cfResponse.ok || !cfOrder) {
    return {
      ok: false,
      status: 400,
      error: 'Failed to verify transaction with payment gateway.',
      gatewayError: rawCfOrder || { status: cfResponse.status },
    };
  }

  if (cfOrder.order_status !== 'PAID') {
    // Check individual payment attempts so cancelled/failed payments fail fast instead of polling forever
    let attemptSummary: ReturnType<typeof summarizeCashfreePaymentAttempt> = null;
    try {
      const paymentsRes = await fetch(`${cashfreeBaseUrl}/orders/${params.orderId}/payments`, {
        method: 'GET',
        headers,
      });
      if (paymentsRes.ok) {
        const paymentsData = await safeParseResponseJson(paymentsRes);
        attemptSummary = summarizeCashfreePaymentAttempt(paymentsData);
      }
    } catch {
      // Non-fatal; fall back to order_status
    }

    if (
      attemptSummary?.status === 'FAILED' ||
      attemptSummary?.status === 'USER_DROPPED' ||
      attemptSummary?.status === 'CANCELLED'
    ) {
      const reason =
        attemptSummary.status === 'USER_DROPPED' || attemptSummary.status === 'CANCELLED'
          ? 'Payment was cancelled before completion.'
          : attemptSummary.errorMessage || 'Payment failed at the bank or gateway.';
      return {
        ok: false,
        status: 400,
        error: reason,
        terminalFailure: true,
        gatewayError: { order_status: cfOrder.order_status, payment_status: attemptSummary.status },
      };
    }

    const isPending = cfOrder.order_status === 'ACTIVE' || cfOrder.order_status === 'PENDING';
    return {
      ok: false,
      status: 400,
      error: `Payment not completed. Status: ${cfOrder.order_status}`,
      pending: isPending,
      terminalFailure: !isPending,
      gatewayError: { order_status: cfOrder.order_status },
    };
  }

  if (cfOrder.order_currency !== 'INR') {
    return {
      ok: false,
      status: 400,
      error: 'Invalid order currency',
      gatewayError: { order_currency: cfOrder.order_currency },
    };
  }

  const cfAmount = Number(cfOrder.order_amount);
  if (!verifyOrderAmountMatch(params.expectedAmount, cfAmount)) {
    return {
      ok: false,
      status: 400,
      error: 'Paid amount does not match order amount',
      gatewayError: { expected: params.expectedAmount, actual: cfAmount },
    };
  }

  const cfCustomerDetails = cfOrder.customer_details as Record<string, unknown> | undefined;
  const cfCustomerId = typeof cfCustomerDetails?.customer_id === 'string' ? cfCustomerDetails.customer_id : undefined;
  if (cfCustomerId && cfCustomerId !== params.expectedUserId) {
    return {
      ok: false,
      status: 403,
      error: 'Customer identifier mismatch',
      gatewayError: { cfCustomerId, expectedUserId: params.expectedUserId },
    };
  }

  if (params.expectedPremiumItemId) {
    const cfOrderTags = cfOrder.order_tags as Record<string, unknown> | undefined;
    const taggedItemId = typeof cfOrderTags?.premiumItemId === 'string' ? cfOrderTags.premiumItemId : undefined;
    if (taggedItemId && taggedItemId !== params.expectedPremiumItemId) {
      return {
        ok: false,
        status: 403,
        error: 'Transaction was authorized for a different item',
        gatewayError: { taggedItemId, expectedPremiumItemId: params.expectedPremiumItemId },
      };
    }
  }

  return { ok: true, cfOrder };
}

/**
 * Validates that the amount paid at the gateway strictly matches the database order amount.
 * Prevents cent-tampering and rounding exploits.
 */
export function verifyOrderAmountMatch(expectedAmount: number, gatewayAmount: number): boolean {
  const expected = Math.round(Number(expectedAmount) * 100);
  const actual = Math.round(Number(gatewayAmount) * 100);
  return expected === actual;
}

/**
 * Generates an unguessable, cryptographically secure Order ID.
 * Format: [prefix]_[timestamp]_[12 random hex chars]
 */
export function generateSecureOrderId(prefix = 'bba_ord'): string {
  const timestamp = Date.now();
  const randomHex = crypto.randomBytes(6).toString('hex');
  return `${prefix}_${timestamp}_${randomHex}`;
}

/**
 * Sanitizes and validates Order ID formats.
 */
export function sanitizeOrderId(orderId: unknown): string | null {
  if (typeof orderId !== 'string') return null;
  const clean = orderId.trim();
  // Valid characters: alphanumeric, underscores, hyphens, length 6 to 64
  if (!/^[a-zA-Z0-9_-]{6,64}$/.test(clean)) {
    return null;
  }
  return clean;
}

/**
 * Validates customer details structure for payment submission.
 */
export function validateCustomerDetails(details?: {
  name?: string;
  email?: string;
  mobile?: string;
}): { valid: boolean; error?: string } {
  if (!details) {
    return { valid: true };
  }

  if (details.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) {
    return { valid: false, error: 'Invalid customer email address format' };
  }

  if (details.mobile) {
    const cleanPhone = details.mobile.replace(/[\s+-]/g, '');
    if (!/^\d{10,15}$/.test(cleanPhone)) {
      return { valid: false, error: 'Mobile number must be between 10 and 15 digits' };
    }
  }

  return { valid: true };
}
