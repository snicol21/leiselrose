import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { applyPrivateNoStore, shouldApplyApiNoStore } from '@/lib/pwa-cache-headers'
import { SHARE_SEARCH_HEADER } from '@/lib/share-search'

const PROTECTED_PREFIXES = ['/studio', '/my-nails']

function needsAuth(pathname: string) {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

const LOGIN_HEADER_PASS = 'x-leisel-final-headers'

export async function proxy(request: NextRequest) {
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

  if (
    pathname === '/login' &&
    (request.method === 'GET' || request.method === 'HEAD') &&
    request.headers.get(LOGIN_HEADER_PASS) !== '1'
  ) {
    const passHeaders = new Headers(request.headers)
    passHeaders.set(LOGIN_HEADER_PASS, '1')
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost'
    const proto = request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', '') || 'http'
    const upstreamUrl = new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, `${proto}://${host}`)
    let upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers: passHeaders,
      redirect: 'manual',
    })
    const location = upstream.headers.get('location')
    if (location && upstream.status >= 300 && upstream.status < 400) {
      upstream = await fetch(new URL(location, upstreamUrl), {
        method: request.method,
        headers: passHeaders,
        redirect: 'manual',
      })
    }
    const headers = new Headers(upstream.headers)
    applyPrivateNoStore(headers)
    return new NextResponse(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    })
  }

  const requestHeaders = new Headers(request.headers)
  if (pathname === '/sets' || pathname.startsWith('/sets/')) {
    requestHeaders.set(SHARE_SEARCH_HEADER, request.nextUrl.search)
  }
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  })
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
    '/sets/:path*',
    '/api/:path*',
  ],
}
