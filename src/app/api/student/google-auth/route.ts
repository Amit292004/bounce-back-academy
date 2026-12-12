import { NextResponse } from 'next/server';
import { OAuth2Client } from 'google-auth-library';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signStudentToken } from '@/lib/auth';
import { logger } from '@/lib/logger'

export async function POST(request: Request) {
  try {
    const { token, accessToken } = await request.json();

    if (!token && !accessToken) {
      return NextResponse.json({ error: 'Token is required' }, { status: 400 });
    }

    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.replace(/['"]/g, '');
    if (!clientId) {
      logger.error('NEXT_PUBLIC_GOOGLE_CLIENT_ID is not configured');
      return NextResponse.json({ error: 'Google configuration missing' }, { status: 500 });
    }

    let email = '';
    let name = 'Google User';
    let rawPicture: string | null = null;

    if (token) {
      const client = new OAuth2Client(clientId);
      const ticket = await client.verifyIdToken({
        idToken: token,
        audience: clientId,
      });

      const payload = ticket.getPayload();
      if (!payload || !payload.email) {
        return NextResponse.json({ error: 'Invalid Google token' }, { status: 401 });
      }
      email = payload.email;
      name = payload.name || 'Google User';
      rawPicture = payload.picture || null;
    } else if (accessToken) {
      const tokenInfoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
        { cache: 'no-store' }
      );
      if (!tokenInfoRes.ok) {
        return NextResponse.json({ error: 'Invalid Google access token' }, { status: 401 });
      }
      const tokenInfo = await tokenInfoRes.json();
      if (tokenInfo.aud !== clientId && tokenInfo.azp !== clientId) {
        return NextResponse.json({ error: 'Google token audience mismatch' }, { status: 401 });
      }

      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      if (!userInfoRes.ok) {
        return NextResponse.json({ error: 'Failed to fetch Google user profile' }, { status: 401 });
      }
      const userInfo = await userInfoRes.json();
      if (!userInfo.email || userInfo.email_verified === false) {
        return NextResponse.json({ error: 'Verified Google email is required' }, { status: 401 });
      }
      email = userInfo.email;
      name = userInfo.name || 'Google User';
      rawPicture = userInfo.picture || null;
    }

    const picture = rawPicture ? rawPicture.replace(/=s\d+(-c)?$/, '=s384-c') : null;

    // Check if user exists
    let user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      // Create new user for Google login
      const randomPassword = Math.random().toString(36).slice(-10) + Math.random().toString(36).slice(-10);
      const hashedPassword = await bcrypt.hash(randomPassword, 10);
      
      user = await prisma.user.create({
        data: {
          email,
          name,
          password: hashedPassword,
          class: 'Not Selected',
          emailVerified: true, // Mark Google users as verified
          image: picture,
        },
      });
    } else {
      const updateData: { emailVerified?: boolean; image?: string } = {};
      if (!user.emailVerified) updateData.emailVerified = true;
      if (!user.image && picture) updateData.image = picture;

      if (Object.keys(updateData).length > 0) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: updateData,
        });
      }
    }

    // Generate JWT session
    const sessionToken = await signStudentToken({ userId: user.id, email: user.email });

    const isNewOrIncomplete = !user.mobile || user.class === 'Not Selected';

    const response = NextResponse.json(
      { 
        success: true, 
        needsProfile: isNewOrIncomplete,
        user: { name: user.name, class: user.class, email: user.email, image: user.image } 
      },
      { status: 200 }
    );
    
    response.cookies.set({
      name: 'student_token',
      value: sessionToken,
      httpOnly: true,
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error) {
    logger.error('Google auth error:', error);
    return NextResponse.json({ error: 'Authentication failed. Please try again.' }, { status: 500 });
  }
}

