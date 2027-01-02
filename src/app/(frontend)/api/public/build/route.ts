import { NextResponse } from 'next/server'
import { APP_BUILD_TEST_COOKIE, APP_BUILD_TEST_HEADER } from '@/lib/app-build'
import { resolveAppBuildId } from '@/lib/app-build-id'
import { PWA_PRIVATE_CACHE_CONTROL } from '@/lib/pwa-request-policy'

function cookieValue(request: Request, name: string): string {
  const raw = request.headers.get('cookie') || ''
  const parts = raw.split(';')
  for (const part of parts) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) {
      try {
        return decodeURIComponent(rest.join('='))
      } catch {
        return rest.join('=')
      }
    }
  }
  return ''
}

export async function GET(request: Request) {
  const override =
    request.headers.get(APP_BUILD_TEST_HEADER) || cookieValue(request, APP_BUILD_TEST_COOKIE)
  return NextResponse.json(
    { buildId: resolveAppBuildId(override) },
    {
      headers: {
        'Cache-Control': PWA_PRIVATE_CACHE_CONTROL,
      },
    },
  )
}
