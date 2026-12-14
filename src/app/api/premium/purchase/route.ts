import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  isCashfreeConfigured,
  isSimulationAllowed,
  generateSecureOrderId,
  normalizeCustomerPhone,
  roundCurrency,
  createCashfreeGatewayOrder,
} from '@/lib/paymentSecurity';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    // 1. Rate Limiting Protection (Max 15 requests/minute per IP)
    const rateLimitResponse = await checkRateLimit(request, 15, 60);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    // 2. Authenticate student session
    const cookieStore = await cookies();
    const token = cookieStore.get('student_token')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Please sign in to make a purchase.' }, { status: 401 });
    }

    const payload = await verifyToken(token);
    if (!payload || !payload.userId) {
      return NextResponse.json({ error: 'Authentication expired. Please sign in again.' }, { status: 401 });
    }

    const userId = payload.userId as string;

    // 3. Parse and sanitize request payload
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request format' }, { status: 400 });
    }

    const { premiumItemId } = body;
    if (!premiumItemId || typeof premiumItemId !== 'string') {
      return NextResponse.json({ error: 'Premium Item ID is required.' }, { status: 400 });
    }

    // 4. Verify item exists and is active
    const premiumItem = await prisma.premiumItem.findUnique({
      where: { id: premiumItemId }
    });

    if (!premiumItem || !premiumItem.isActive) {
      return NextResponse.json({ error: 'The requested course is no longer available.' }, { status: 404 });
    }

    // 5. Verify if already purchased
    const existingPurchase = await prisma.purchase.findUnique({
      where: {
        userId_premiumItemId: {
          userId,
          premiumItemId
        }
      }
    });

    if (existingPurchase) {
      return NextResponse.json({ success: true, alreadyUnlocked: true, message: 'You have already unlocked this item!' });
    }

    // 6. Fetch user details
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, mobile: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'User account not found.' }, { status: 404 });
    }

    const orderId = generateSecureOrderId('bba_sngl');
    const itemPrice = roundCurrency(premiumItem.price);
    const customerName = (user.name || 'Student').trim().slice(0, 100);
    const customerEmail = (user.email || 'student@bouncebackacademy.com').trim().toLowerCase();
    const customerPhone = normalizeCustomerPhone(user.mobile);

    // 7. Free Item Checkout
    if (itemPrice === 0) {
      await prisma.$transaction(async (tx) => {
        await tx.order.create({
          data: {
            id: orderId,
            userId,
            subtotal: 0,
            discountAmount: 0,
            totalAmount: 0,
            status: 'FREE',
            paymentGateway: 'free',
            customerName,
            customerEmail,
            customerPhone,
            items: {
              create: [{
                premiumItemId: premiumItem.id,
                price: 0,
                originalPrice: premiumItem.originalPrice,
                title: premiumItem.title,
              }],
            },
          },
        });

        await tx.purchase.upsert({
          where: {
            userId_premiumItemId: {
              userId,
              premiumItemId,
            },
          },
          create: {
            userId,
            premiumItemId,
          },
          update: {},
        });

        await tx.cartItem.deleteMany({
          where: { userId, premiumItemId },
        });
      });

      return NextResponse.json({
        mode: 'free',
        success: true,
        orderId,
        alreadyUnlocked: true,
        message: `Successfully enrolled in "${premiumItem.title}"!`,
        premiumItem,
      });
    }

    // 8. Paid Checkout Guards
    const hasCashfreeKeys = isCashfreeConfigured();

    if (hasCashfreeKeys && itemPrice < 1) {
      return NextResponse.json(
        { error: 'Minimum payable amount for online payment is ₹1.00.' },
        { status: 400 }
      );
    }

    if (!hasCashfreeKeys && !isSimulationAllowed()) {
      return NextResponse.json(
        {
          error: 'Online payments are currently undergoing scheduled maintenance. Please contact academy support.',
          maintenance: true,
        },
        { status: 503 }
      );
    }

    await prisma.order.create({
      data: {
        id: orderId,
        userId,
        subtotal: itemPrice,
        discountAmount: 0,
        totalAmount: itemPrice,
        status: 'PENDING',
        paymentGateway: hasCashfreeKeys ? 'cashfree' : 'simulated',
        customerName,
        customerEmail,
        customerPhone,
        items: {
          create: [{
            premiumItemId: premiumItem.id,
            price: itemPrice,
            originalPrice: premiumItem.originalPrice,
            title: premiumItem.title,
          }],
        },
      },
    });

    if (hasCashfreeKeys) {
      const cfResult = await createCashfreeGatewayOrder({
        request,
        orderId,
        amount: itemPrice,
        customerId: userId,
        customerName,
        customerEmail,
        customerPhone,
        returnPath: `/payment/return?order_id={order_id}&premiumItemId=${encodeURIComponent(premiumItemId)}`,
        webhookPath: '/api/premium/purchase/webhook',
        orderNote: premiumItem.title,
        orderTags: {
          orderId,
          premiumItemId,
          userId,
        },
      });

      if (cfResult.ok) {
        await prisma.order.update({
          where: { id: orderId },
          data: {
            paymentSessionId: cfResult.paymentSessionId,
            gatewayOrderId: cfResult.orderId,
          },
        });

        return NextResponse.json({
          mode: 'cashfree',
          paymentSessionId: cfResult.paymentSessionId,
          orderId: cfResult.orderId,
          amount: cfResult.amount,
          currency: 'INR',
          environment: cfResult.environment,
          premiumItem
        });
      }

      logger.error('Cashfree single purchase order creation failed:', cfResult.gatewayError || cfResult.error);
      await prisma.order.update({
        where: { id: orderId },
        data: { status: 'FAILED' },
      }).catch(() => {});

      return NextResponse.json(
        { error: cfResult.error },
        { status: cfResult.status }
      );
    }

    // Default Fallback: Simulated Sandbox Mode (Allowed only in local dev)
    return NextResponse.json({
      mode: 'simulated',
      orderId,
      amount: itemPrice,
      premiumItem
    });
  } catch (error) {
    logger.error('Purchase initiation error:', error);
    return NextResponse.json({ error: 'Failed to process checkout request.' }, { status: 500 });
  }
}
