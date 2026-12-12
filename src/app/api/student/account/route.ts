import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { logger } from '@/lib/logger';

export async function DELETE(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('student_token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const payload = await verifyToken(token);
    if (!payload || typeof payload.userId !== 'string') {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    let body: { confirmation?: unknown } = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    if (typeof body.confirmation !== 'string' || body.confirmation.trim() !== 'DELETE') {
      return NextResponse.json(
        { error: 'Please type DELETE to confirm account deletion.' },
        { status: 400 }
      );
    }

    const userId = payload.userId;

    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!existingUser) {
      const notFoundRes = NextResponse.json({ error: 'Account not found' }, { status: 404 });
      notFoundRes.cookies.delete('student_token');
      notFoundRes.cookies.delete('selected_class');
      return notFoundRes;
    }

    await prisma.$transaction(async (tx) => {
      await tx.lessonCompletion.deleteMany({
        where: { userId },
      });
      await tx.user.delete({
        where: { id: userId },
      });
    });

    const response = NextResponse.json({ success: true });
    response.cookies.delete('student_token');
    response.cookies.delete('selected_class');
    return response;
  } catch (error) {
    logger.error('Delete account error:', error);
    return NextResponse.json(
      { error: 'Failed to delete account. Please try again.' },
      { status: 500 }
    );
  }
}
