import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';

export interface AdminSessionPayload {
  adminId: string;
  username?: string;
}

export interface StudentSessionPayload {
  userId: string;
  email?: string;
}

/**
 * Verifies the active admin_token cookie and returns the decoded admin payload, or null.
 */
export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('admin_token')?.value;
    if (!token) return null;

    const payload = await verifyToken(token);
    if (!payload || !payload.adminId || payload.preAuth) return null;

    return {
      adminId: String(payload.adminId),
      username: typeof payload.username === 'string' ? payload.username : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Returns a 401 NextResponse if no verified admin session is present, otherwise null.
 */
export async function requireAdminResponse(): Promise<NextResponse | null> {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return null;
}

/**
 * Verifies the active student_token cookie and returns the decoded student payload, or null.
 */
export async function getStudentSession(): Promise<StudentSessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('student_token')?.value;
    if (!token) return null;

    const payload = await verifyToken(token);
    if (!payload || !payload.userId) return null;

    return {
      userId: String(payload.userId),
      email: typeof payload.email === 'string' ? payload.email : undefined,
    };
  } catch {
    return null;
  }
}
