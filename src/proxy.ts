import { NextResponse } from 'next/server'
import type { NextProxy } from 'next/server'
import { verifyToken } from '@/lib/auth'

// Vercel Deployment Trigger: Finalizing environment variable and proxy migration
export const proxy: NextProxy = async (request) => {
  const { pathname } = request.nextUrl
  const method = request.method

  // API routes protection
  if (pathname.startsWith('/api/admin')) {
    // Exempt auth routes (any method)
    if (pathname === '/api/admin/login' || pathname === '/api/admin/google-auth' || pathname === '/api/admin/logout') {
      return NextResponse.next()
    }

    // Exempt public GET endpoints used by student-facing components
    const publicGetPaths = new Set([
      '/api/admin/branding',
      '/api/admin/courses',
      '/api/admin/subjects',
      '/api/admin/chapters',
      '/api/admin/years',
      '/api/admin/material-types',
    ]);
    if (method === 'GET' && publicGetPaths.has(pathname)) {
      return NextResponse.next()
    }

    const token = request.cookies.get('admin_token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: No token provided' }, { status: 401 })
    }

    const verifiedToken = await verifyToken(token)
    if (!verifiedToken || !verifiedToken.adminId || verifiedToken.preAuth) {
      const response = NextResponse.json({ error: 'Unauthorized: Invalid token' }, { status: 401 })
      response.cookies.delete('admin_token')
      return response
    }
  }

  // Admin dashboard page routes protection
  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    const token = request.cookies.get('admin_token')?.value

    if (!token) {
      return NextResponse.redirect(new URL('/admin/login', request.url))
    }

    const verifiedToken = await verifyToken(token)

    if (!verifiedToken || !verifiedToken.adminId || verifiedToken.preAuth) {
      // Invalid, expired, or pre-auth token
      const response = NextResponse.redirect(new URL('/admin/login', request.url))
      response.cookies.delete('admin_token')
      return response
    }
  }

  return NextResponse.next()
}

export default proxy

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
}
