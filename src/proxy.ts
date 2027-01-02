import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { headersForDecodedProxyBody } from '@/lib/decoded-proxy-headers'
import { promoteLaunchHead } from '@/lib/launch-head-order'
import { applyPrivateNoStore, shouldApplyApiNoStore } from '@/lib/pwa-cache-headers'
import { isRscRequest } from '@/lib/pwa-request-policy'
import { isPreviewImagePath } from '@/lib/preview-path'
import { defaultPostLoginPath } from '@/lib/safe-path'
import { SHARE_SEARCH_HEADER } from '@/lib/share-search'

const PROTECTED_PREFIXES = ['/studio', '/my-nails']

function needsAuth(pathname: string) {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

const LOGIN_HEADER_PASS = 'x-leisel-final-headers'
const LAUNCH_HEADER_PASS = 'x-leisel-launch-head'
const LOGIN_SESSION_TIMEOUT_MS = 1500

async function signedInLoginDestination(request: NextRequest): Promise<string | null> {
  if (!request.cookies.get('payload-token')?.value) return null
  try {
    const sessionUrl = new URL('/api/account/session', request.url)
    const response = await fetch(sessionUrl, {
      method: 'GET',
      headers: {
        cookie: request.headers.get('cookie') || '',
      },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(LOGIN_SESSION_TIMEOUT_MS),
    })
    if (!response.ok) return null
    const body = (await response.json()) as { role?: unknown }
    if (body.role === 'admin' || body.role === 'co_admin' || body.role === 'client') {
      return defaultPostLoginPath(body.role)
    }
    return null
  } catch {
    return null
  }
}

function isLoginFlightRequest(request: NextRequest) {
  if (
    isRscRequest(
      { url: request.url, headers: request.headers, method: request.method },
      request.nextUrl,
    )
  ) {
    return true
  }
  return Boolean(
    request.headers.get('next-router-segment-prefetch') ||
      request.headers.get('Next-Router-Segment-Prefetch'),
  )
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (
    pathname === '/login' &&
    (request.method === 'GET' || request.method === 'HEAD') &&
    !isPreviewImagePath(pathname)
  ) {
    const destination = await signedInLoginDestination(request)
    if (destination) {
      const redirect = NextResponse.redirect(new URL(destination, request.url))
      applyPrivateNoStore(redirect.headers)
      return redirect
    }
  }

  if (needsAuth(pathname) && !isPreviewImagePath(pathname)) {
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
    (pathname === '/' || pathname === '/studio' || pathname.startsWith('/studio/')) &&
    (request.method === 'GET' || request.method === 'HEAD') &&
    request.headers.get(LAUNCH_HEADER_PASS) !== '1' &&
    !isLoginFlightRequest(request)
  ) {
    const passHeaders = new Headers(request.headers)
    passHeaders.set(LAUNCH_HEADER_PASS, '1')
    passHeaders.set('x-leisel-pathname', pathname)
    const upstream = await fetch(request.nextUrl, {
      method: request.method,
      headers: passHeaders,
      redirect: 'manual',
    })
    const headers = headersForDecodedProxyBody(upstream.headers)
    if (needsAuth(pathname) || shouldApplyApiNoStore(pathname)) {
      applyPrivateNoStore(headers)
    }
    const contentType = headers.get('content-type') || ''
    if (request.method === 'HEAD' || !contentType.includes('text/html')) {
      return new NextResponse(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers,
      })
    }
    const html = promoteLaunchHead(await upstream.text())
    return new NextResponse(html, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    })
  }

  if (
    pathname === '/login' &&
    (request.method === 'GET' || request.method === 'HEAD') &&
    request.headers.get(LOGIN_HEADER_PASS) !== '1' &&
    !isLoginFlightRequest(request)
  ) {
    const passHeaders = new Headers(request.headers)
    passHeaders.set(LOGIN_HEADER_PASS, '1')
    const upstream = await fetch(request.nextUrl, {
      method: request.method,
      headers: passHeaders,
      redirect: 'manual',
    })
    const headers = headersForDecodedProxyBody(upstream.headers)
    applyPrivateNoStore(headers)
    return new NextResponse(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    })
  }

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-leisel-pathname', pathname)
  if (pathname === '/sets' || pathname.startsWith('/sets/')) {
    requestHeaders.set(SHARE_SEARCH_HEADER, request.nextUrl.search)
  }
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  })
  if (
    !isPreviewImagePath(pathname) &&
    (needsAuth(pathname) || shouldApplyApiNoStore(pathname) || pathname === '/login')
  ) {
    applyPrivateNoStore(response.headers)
  }
  return response
}

export const config = {
  matcher: [
    '/',
    '/studio/:path*',
    '/my-nails/:path*',
    '/studio',
    '/my-nails',
    '/login',
    '/sets/:path*',
    '/receipt/:path*',
    '/invite/:path*',
    '/refer/:path*',
    '/lookbook/:path*',
    '/api/:path*',
  ],
}
