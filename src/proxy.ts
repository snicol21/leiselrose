import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { applyPrivateNoStore, shouldApplyApiNoStore } from '@/lib/pwa-cache-headers'

const PROTECTED_PREFIXES = ['/studio', '/my-nails']

function needsAuth(pathname: string) {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (needsAuth(pathname)) {
    const token = request.cookies.get('payload-token')?.value
    if (!token) {
      const login = new URL('/login', request.url)
      login.searchParams.set('next', pathname)
      const redirect = NextResponse.redirect(login)
      applyPrivateNoStore(redirect.headers)
      return redirect
    }
  }

  const response = NextResponse.next()
  if (needsAuth(pathname) || shouldApplyApiNoStore(pathname) || pathname === '/login') {
    applyPrivateNoStore(response.headers)
  }
  return response
}

export const config = {
  matcher: [
    '/studio/:path*',
    '/my-nails/:path*',
    '/studio',
    '/my-nails',
    '/login',
    '/api/:path*',
  ],
}
