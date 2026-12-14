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

    // 2. Authenticate the student session
    const cookieStore = await cookies();
    const token = cookieStore.get('student_token')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Please sign in to complete purchase.' }, { status: 401 });
    }

    const payload = await verifyToken(token);
    if (!payload || !payload.userId) {
      return NextResponse.json({ error: 'Authentication expired. Please sign in again.' }, { status: 401 });
    }

    const userId = payload.userId as string;

    // 3. Parse and sanitize payload
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request format' }, { status: 400 });
    }

    const { premiumItemId, orderId, cashfreeOrderId, simulatedConfirm } = body;
    const targetOrderId = sanitizeOrderId(orderId || cashfreeOrderId);

    const dbOrder = targetOrderId
      ? await prisma.order.findFirst({
          where: {
            OR: [{ id: targetOrderId }, { gatewayOrderId: targetOrderId }],
          },
          include: {
            items: true,
          },
        })
      : null;

    if (dbOrder && dbOrder.userId !== userId) {
      logger.warn(`Unauthorized verification attempt on single-item order ${targetOrderId} by user ${userId}`);
      return NextResponse.json({ error: 'Unauthorized order access.' }, { status: 403 });
    }

    const resolvedItemId =
      typeof premiumItemId === 'string' && premiumItemId.trim().length > 0
        ? premiumItemId.trim()
        : dbOrder?.items?.[0]?.premiumItemId;

    if (!resolvedItemId) {
      return NextResponse.json({ error: 'Premium Item ID is required.' }, { status: 400 });
    }

    // Verify product exists
    const premiumItem = await prisma.premiumItem.findUnique({
      where: { id: resolvedItemId }
    });

    if (!premiumItem) {
      return NextResponse.json({ error: 'Premium listing was not found.' }, { status: 404 });
    }

    // Idempotent Check: If user already owns it, ensure order/cart are reconciled and return success
    const existingPurchase = await prisma.purchase.findUnique({
      where: {
        userId_premiumItemId: {
          userId,
          premiumItemId: resolvedItemId,
        },
      },
    });

    if (existingPurchase) {
      if (dbOrder && dbOrder.status === 'PENDING') {
        await prisma.order.update({
          where: { id: dbOrder.id },
          data: { status: 'PAID' },
        }).catch(() => {});
      }
      await prisma.cartItem.deleteMany({
        where: { userId, premiumItemId: resolvedItemId },
      }).catch(() => {});

      return NextResponse.json({
        success: true,
        alreadyUnlocked: true,
        message: `You already have access to "${premiumItem.title}"!`,
        purchase: existingPurchase,
        items: [{ id: premiumItem.id, title: premiumItem.title, type: premiumItem.type }],
      });
    }

    // 4. Handle Simulated Confirmation Mode (strictly restricted to local dev)
    if (simulatedConfirm) {
      if (!isSimulationAllowed()) {
        logger.error(`Blocked unauthorized single-item simulated verification attempt for item ${resolvedItemId} in production`);
        return NextResponse.json(
          { error: 'Simulated purchases are strictly disabled in production environment.' },
          { status: 403 }
        );
      }

      const purchase = await prisma.$transaction(async (tx) => {
        if (dbOrder) {
          await tx.order.update({
            where: { id: dbOrder.id },
            data: { status: 'PAID' },
          });
        }

        await tx.cartItem.deleteMany({
          where: { userId, premiumItemId: resolvedItemId },
        });

        return tx.purchase.upsert({
          where: {
            userId_premiumItemId: {
              userId,
              premiumItemId: resolvedItemId
            }
          },
          create: {
            userId,
            premiumItemId: resolvedItemId
          },
          update: {}
        });
      });

      return NextResponse.json({
        success: true,
        message: `Successfully unlocked "${premiumItem.title}"!`,
        purchase,
        items: [{ id: premiumItem.id, title: premiumItem.title, type: premiumItem.type }],
      });
    }

    // 5. Authoritative Cashfree Verification — fetch order status from Cashfree API
    if (!targetOrderId) {
      return NextResponse.json({ error: 'Valid Cashfree order ID is required for verification.' }, { status: 400 });
    }

    const expectedAmount = dbOrder?.totalAmount ?? premiumItem.price;
    const cfVerify = await verifyCashfreeGatewayOrder({
      orderId: dbOrder?.gatewayOrderId || targetOrderId,
      expectedAmount,
      expectedUserId: userId,
      expectedPremiumItemId: resolvedItemId,
    });

    if (!cfVerify.ok) {
      logger.warn('Single-item Cashfree verification incomplete/rejected:', cfVerify.gatewayError || cfVerify.error);
      return NextResponse.json(
        {
          error: cfVerify.error,
          pending: Boolean(cfVerify.pending),
          terminalFailure: Boolean(cfVerify.terminalFailure),
        },
        { status: cfVerify.status }
      );
    }

    // Write verified unlock, mark Order PAID, and remove from cart atomically
    const purchase = await prisma.$transaction(async (tx) => {
      if (dbOrder) {
        await tx.order.update({
          where: { id: dbOrder.id },
          data: { status: 'PAID' },
        });
      }

      await tx.cartItem.deleteMany({
        where: { userId, premiumItemId: resolvedItemId },
      });

      return tx.purchase.upsert({
        where: {
          userId_premiumItemId: {
            userId,
            premiumItemId: resolvedItemId
          }
        },
        create: {
          userId,
          premiumItemId: resolvedItemId
        },
        update: {}
      });
    });

    logger.info(`Successfully verified and unlocked course ${premiumItem.id} for user ${userId}`);

    return NextResponse.json({
      success: true,
      message: `Successfully unlocked "${premiumItem.title}"!`,
      purchase,
      items: [{ id: premiumItem.id, title: premiumItem.title, type: premiumItem.type }],
    });
  } catch (error) {
    logger.error('Purchase verification error:', error);
    return NextResponse.json({ error: 'Failed to verify transaction.' }, { status: 500 });
  }
}
