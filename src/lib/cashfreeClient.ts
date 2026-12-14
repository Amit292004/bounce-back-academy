"use client";

export interface CashfreeCheckoutResult {
  error?: { message?: string; code?: string; type?: string };
  redirect?: boolean;
  paymentDetails?: { paymentMessage?: string };
}

export interface CashfreeInstance {
  checkout: (options: {
    paymentSessionId: string;
    redirectTarget: '_self' | '_modal' | '_blank' | '_top';
  }) => Promise<CashfreeCheckoutResult | void>;
}

export type CashfreeConstructor = (options: { mode: 'production' | 'sandbox' }) => CashfreeInstance;

const CASHFREE_SDK_URL = 'https://sdk.cashfree.com/js/v3/cashfree.js';

export function loadCashfreeSdk(): Promise<boolean> {
  if (typeof window === 'undefined') {
    return Promise.resolve(false);
  }

  const win = window as unknown as { Cashfree?: CashfreeConstructor };
  if (typeof win.Cashfree === 'function') {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const existingScript = document.querySelector(`script[src="${CASHFREE_SDK_URL}"]`) as HTMLScriptElement | null;
    if (existingScript) {
      let resolved = false;
      const finish = (ok: boolean) => {
        if (resolved) return;
        resolved = true;
        resolve(ok);
      };

      const checkReady = () => {
        if (typeof win.Cashfree === 'function') {
          finish(true);
        }
      };

      existingScript.addEventListener('load', checkReady, { once: true });
      existingScript.addEventListener(
        'error',
        () => {
          existingScript.remove();
          finish(false);
        },
        { once: true }
      );

      let attempts = 0;
      const interval = setInterval(() => {
        attempts += 1;
        if (typeof win.Cashfree === 'function') {
          clearInterval(interval);
          finish(true);
        } else if (attempts >= 40) {
          clearInterval(interval);
          finish(false);
        }
      }, 100);
      return;
    }

    const script = document.createElement('script');
    script.src = CASHFREE_SDK_URL;
    script.async = true;
    script.onload = () => resolve(typeof win.Cashfree === 'function');
    script.onerror = () => {
      script.remove();
      resolve(false);
    };
    document.body.appendChild(script);
  });
}

export async function launchCashfreeCheckout(params: {
  paymentSessionId: string;
  environment?: 'production' | 'sandbox';
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!params.paymentSessionId) {
    return { ok: false, error: 'Missing payment session identifier from gateway.' };
  }

  const loaded = await loadCashfreeSdk();
  if (!loaded) {
    return {
      ok: false,
      error:
        'Unable to load Cashfree Payment SDK. If you are using an ad-blocker or Brave Shields, please allow sdk.cashfree.com and try again.',
    };
  }

  const win = window as unknown as { Cashfree?: CashfreeConstructor };
  if (typeof win.Cashfree !== 'function') {
    return { ok: false, error: 'Cashfree Payment SDK failed to initialize.' };
  }

  try {
    const mode: 'production' | 'sandbox' =
      params.environment === 'sandbox' ? 'sandbox' : 'production';
    const cashfree = win.Cashfree({ mode });
    const result = await cashfree.checkout({
      paymentSessionId: params.paymentSessionId,
      redirectTarget: '_self',
    });

    if (result && result.error) {
      return {
        ok: false,
        error: result.error.message || 'Payment checkout could not be started.',
      };
    }

    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to launch Cashfree checkout.';
    return { ok: false, error: message };
  }
}
