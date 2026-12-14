import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  isSimulationAllowed,
  sanitizeOrderId,
  verifyCashfreeGatewayOrder,
} from '@/lib/paymentSecurity';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    // 1. Rate Limiting Protection (Max 20 verify requests/minute per IP)
    const rateLimitResponse = await checkRateLimit(request, 20, 60);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    // 2. Authenticate student session
    const cookieStore = await cookies();
    const token = cookieStore.get('student_token')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Please sign in to verify order.' }, { status: 401 });
    }

    const payload = await verifyToken(token);
    if (!payload || !payload.userId) {
      return NextResponse.json({ error: 'Authentication expired.' }, { status: 401 });
    }

    const userId = payload.userId as string;

    // 3. Parse and sanitize payload
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request format' }, { status: 400 });
    }

    const { orderId, cashfreeOrderId, simulatedConfirm } = body;
    const rawTargetId = orderId || cashfreeOrderId;
    const targetOrderId = sanitizeOrderId(rawTargetId);

    if (!targetOrderId) {
      return NextResponse.json({ error: 'Valid Order ID is required for verification.' }, { status: 400 });
    }

    // 4. Find order in DB
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id: targetOrderId }, { gatewayOrderId: targetOrderId }],
      },
      include: {
        items: {
          include: {
            premiumItem: {
              select: { id: true, title: true, type: true, className: true },
            },
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order record not found.' }, { status: 404 });
    }

    // 5. Strict Authorization: Ensure order belongs to authenticated user
    if (order.userId !== userId) {
      logger.warn(`Unauthorized verification attempt on order ${targetOrderId} by user ${userId}`);
      return NextResponse.json({ error: 'Unauthorized order access.' }, { status: 403 });
    }

    // 6. Idempotent check: If order is already PAID or FREE, return success immediately
    if (order.status === 'PAID' || order.status === 'FREE') {
      return NextResponse.json({
        success: true,
        alreadyProcessed: true,
        message: 'Order access is already verified and active!',
        orderId: order.id,
        items: order.items.map((i) => ({
          id: i.premiumItemId,
          title: i.title,
          type: i.premiumItem.type,
        })),
      });
    }

    // 7. Security Enforcement on Simulated Confirmation
    if (simulatedConfirm) {
      if (!isSimulationAllowed()) {
        logger.error(`Blocked unauthorized simulated verification attempt on order ${targetOrderId} in production`);
        return NextResponse.json(
          { error: 'Simulated payments are strictly disabled in production environment.' },
          { status: 403 }
        );
      }
      // Allowed simulated confirmation proceeds to fulfillment (local dev only)
    } else {
      // 8. Authoritative Cashfree Gateway Verification
      const cfVerify = await verifyCashfreeGatewayOrder({
        orderId: order.gatewayOrderId || order.id,
        expectedAmount: order.totalAmount,
        expectedUserId: userId,
      });

      if (!cfVerify.ok) {
        logger.warn('Checkout gateway verification incomplete/rejected:', cfVerify.gatewayError || cfVerify.error);
        return NextResponse.json(
          {
            error: cfVerify.error,
            pending: Boolean(cfVerify.pending),
            terminalFailure: Boolean(cfVerify.terminalFailure),
          },
          { status: cfVerify.status }
        );
      }
    }

    // 9. Atomic Fulfillment in Database Transaction
    await prisma.$transaction(async (tx) => {
      // Update order status to PAID
      await tx.order.update({
        where: { id: order.id },
        data: { status: 'PAID' },
      });

      // Grant course entitlement for all items in order
      for (const item of order.items) {
        await tx.purchase.upsert({
          where: {
            userId_premiumItemId: {
              userId,
              premiumItemId: item.premiumItemId,
            },
          },
          create: {
            userId,
            premiumItemId: item.premiumItemId,
          },
          update: {},
        });
      }

      // Remove purchased items from Cart
      await tx.cartItem.deleteMany({
        where: {
          userId,
          premiumItemId: { in: order.items.map((i) => i.premiumItemId) },
        },
      });
    });

    logger.info(`Successfully verified and fulfilled order ${order.id} for user ${userId}`);

    return NextResponse.json({
      success: true,
      message: 'Payment verified successfully! All courses have been added to your account.',
      orderId: order.id,
      items: order.items.map((i) => ({
        id: i.premiumItemId,
        title: i.title,
        type: i.premiumItem.type,
      })),
    });
  } catch (error) {
    logger.error('Checkout verification error:', error);
    return NextResponse.json({ error: 'Transaction verification failed.' }, { status: 500 });
  }
}
