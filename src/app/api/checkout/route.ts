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
  validateCustomerDetails,
  normalizeCustomerPhone,
  roundCurrency,
  createCashfreeGatewayOrder,
} from '@/lib/paymentSecurity';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    // 1. Rate Limiting Protection (Max 15 checkout creation requests/minute per IP)
    const rateLimitResponse = await checkRateLimit(request, 15, 60);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    // 2. Authenticate student session
    const cookieStore = await cookies();
    const token = cookieStore.get('student_token')?.value;

    if (!token) {
      return NextResponse.json(
        { error: 'Please sign in to proceed with checkout', requireLogin: true },
        { status: 401 }
      );
    }

    const payload = await verifyToken(token);
    if (!payload || !payload.userId) {
      return NextResponse.json(
        { error: 'Your session has expired. Please sign in again.', requireLogin: true },
        { status: 401 }
      );
    }

    const userId = payload.userId as string;

    // 3. Parse and sanitize request body
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request format' }, { status: 400 });
    }

    const { itemIds, couponCode, customerDetails } = body;

    // Strict validation of itemIds array
    if (!Array.isArray(itemIds) || itemIds.length === 0) {
      return NextResponse.json({ error: 'Your cart is empty' }, { status: 400 });
    }

    const cleanItemIds = Array.from(
      new Set(itemIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
    );

    if (cleanItemIds.length === 0) {
      return NextResponse.json({ error: 'Invalid course selections in cart' }, { status: 400 });
    }

    // Customer details validation
    const customerValidation = validateCustomerDetails(customerDetails);
    if (!customerValidation.valid) {
      return NextResponse.json({ error: customerValidation.error }, { status: 400 });
    }

    // 4. Fetch courses from database (authoritative prices server-side)
    const dbCourses = await prisma.premiumItem.findMany({
      where: {
        id: { in: cleanItemIds },
        isActive: true,
      },
    });

    if (dbCourses.length === 0) {
      return NextResponse.json(
        { error: 'Selected courses are no longer available for purchase' },
        { status: 404 }
      );
    }

    // 5. Fetch user profile
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, mobile: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User account not found' }, { status: 404 });
    }

    // 6. Check existing enrollments to prevent duplicate purchases
    const existingPurchases = await prisma.purchase.findMany({
      where: {
        userId,
        premiumItemId: { in: dbCourses.map((c) => c.id) },
      },
      select: { premiumItemId: true },
    });

    const ownedIdSet = new Set(existingPurchases.map((p) => p.premiumItemId));
    const coursesToBuy = dbCourses.filter((c) => !ownedIdSet.has(c.id));

    if (coursesToBuy.length === 0) {
      return NextResponse.json(
        {
          error: 'You are already enrolled in all selected courses!',
          allEnrolled: true,
        },
        { status: 400 }
      );
    }

    // 7. Calculate subtotal strictly using trusted database prices
    const subtotal = coursesToBuy.reduce((sum, item) => sum + item.price, 0);

    // 8. Validate coupon code server-side against DB rules
    let discountAmount = 0;
    let validatedCouponCode: string | null = null;

    if (couponCode && typeof couponCode === 'string') {
      const cleanCoupon = couponCode.trim().toUpperCase();
      const coupon = await prisma.coupon.findUnique({
        where: { code: cleanCoupon },
      });

      if (coupon && coupon.isActive) {
        const notExpired = !coupon.expiresAt || new Date(coupon.expiresAt) > new Date();
        const meetsMin = !coupon.minSubtotal || subtotal >= coupon.minSubtotal;

        if (notExpired && meetsMin) {
          validatedCouponCode = coupon.code;
          if (coupon.discountType === 'PERCENT') {
            discountAmount = (subtotal * coupon.value) / 100;
            if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
              discountAmount = coupon.maxDiscount;
            }
          } else {
            discountAmount = Math.min(coupon.value, subtotal);
          }
        }
      }
    }

    discountAmount = roundCurrency(discountAmount);
    const finalAmount = Math.max(0, roundCurrency(subtotal - discountAmount));

    // Generate cryptographically unguessable order ID
    const orderId = generateSecureOrderId('bba_ord');

    const customerName = (customerDetails?.name || user.name || 'Student').trim().slice(0, 100);
    const customerEmail = (customerDetails?.email || user.email).trim().toLowerCase();
    const customerPhone = normalizeCustomerPhone(customerDetails?.mobile || user.mobile);

    // 9. Handle Free Checkout (finalAmount === 0, e.g. 100% coupon or ₹0 courses)
    if (finalAmount === 0) {
      await prisma.$transaction(async (tx) => {
        // Create Order record with FREE status
        await tx.order.create({
          data: {
            id: orderId,
            userId,
            subtotal,
            discountAmount,
            totalAmount: 0,
            couponCode: validatedCouponCode,
            status: 'FREE',
            paymentGateway: 'free',
            customerName,
            customerEmail,
            customerPhone,
            items: {
              create: coursesToBuy.map((c) => ({
                premiumItemId: c.id,
                price: c.price,
                originalPrice: c.originalPrice,
                title: c.title,
              })),
            },
          },
        });

        // Grant enrollment for all items in order
        for (const course of coursesToBuy) {
          await tx.purchase.upsert({
            where: {
              userId_premiumItemId: {
                userId,
                premiumItemId: course.id,
              },
            },
            create: {
              userId,
              premiumItemId: course.id,
            },
            update: {},
          });
        }

        // Remove purchased items from cart
        await tx.cartItem.deleteMany({
          where: {
            userId,
            premiumItemId: { in: coursesToBuy.map((c) => c.id) },
          },
        });
      });

      return NextResponse.json({
        mode: 'free',
        success: true,
        orderId,
        message: 'Enrollment successful! You have free lifetime access.',
        courses: coursesToBuy.map((c) => ({ id: c.id, title: c.title })),
      });
    }

    // 10. Handle Paid Checkout
    const hasCashfree = isCashfreeConfigured();

    if (hasCashfree && finalAmount < 1) {
      return NextResponse.json(
        {
          error:
            'Minimum payable amount for online payment is ₹1.00. Please adjust your cart or apply a 100% free coupon.',
        },
        { status: 400 }
      );
    }

    if (!hasCashfree && !isSimulationAllowed()) {
      // In production without keys, NEVER allow bypass!
      return NextResponse.json(
        {
          error: 'Online payments are currently undergoing scheduled maintenance. Please contact academy support for enrollment.',
          maintenance: true,
        },
        { status: 503 }
      );
    }

    // Create PENDING Order in Database before gateway handoff
    await prisma.order.create({
      data: {
        id: orderId,
        userId,
        subtotal,
        discountAmount,
        totalAmount: finalAmount,
        couponCode: validatedCouponCode,
        status: 'PENDING',
        paymentGateway: hasCashfree ? 'cashfree' : 'simulated',
        customerName,
        customerEmail,
        customerPhone,
        items: {
          create: coursesToBuy.map((c) => ({
            premiumItemId: c.id,
            price: c.price,
            originalPrice: c.originalPrice,
            title: c.title,
          })),
        },
      },
    });

    if (hasCashfree) {
      const cfResult = await createCashfreeGatewayOrder({
        request,
        orderId,
        amount: finalAmount,
        customerId: userId,
        customerName,
        customerEmail,
        customerPhone,
        returnPath: '/payment/return?order_id={order_id}&mode=cart',
        webhookPath: '/api/checkout/webhook',
        orderNote: `Enrollment in ${coursesToBuy.length} Course${coursesToBuy.length > 1 ? 's' : ''}`,
        orderTags: {
          orderId,
          userId,
          itemCount: String(coursesToBuy.length),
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
          orderId: cfResult.orderId,
          paymentSessionId: cfResult.paymentSessionId,
          amount: cfResult.amount,
          currency: 'INR',
          environment: cfResult.environment,
          courses: coursesToBuy.map((c) => ({ id: c.id, title: c.title, price: c.price })),
        });
      }

      logger.error('Cashfree order creation failed:', cfResult.gatewayError || cfResult.error);
      await prisma.order.update({
        where: { id: orderId },
        data: { status: 'FAILED' },
      }).catch(() => {});

      return NextResponse.json({ error: cfResult.error }, { status: cfResult.status });
    }

    // 11. Local development fallback only
    return NextResponse.json({
      mode: 'simulated',
      orderId,
      amount: finalAmount,
      currency: 'INR',
      courses: coursesToBuy.map((c) => ({ id: c.id, title: c.title, price: c.price })),
    });
  } catch (error) {
    logger.error('Checkout error:', error);
    return NextResponse.json({ error: 'Failed to process checkout request' }, { status: 500 });
  }
}
