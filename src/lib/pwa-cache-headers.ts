import {
  PWA_PRIVATE_CACHE_CONTROL,
  PWA_SW_CACHE_CONTROL,
  apiPathNeedsPrivateCache,
} from './pwa-request-policy'
import { STUDIO_VCARD_PATH, studioVcardHeaders } from './studio-vcard'

export function pwaConfigHeaders(): Array<{
  source: string
  headers: Array<{ key: string; value: string }>
}> {
  const noStore = [
    { key: 'Cache-Control', value: PWA_PRIVATE_CACHE_CONTROL },
    { key: 'Vary', value: 'Cookie' },
  ]
  return [
    {
      source: '/sw.js',
      headers: [
        { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        { key: 'Cache-Control', value: PWA_SW_CACHE_CONTROL },
        { key: 'Service-Worker-Allowed', value: '/' },
      ],
    },
    {
      source: '/offline.html',
      headers: [{ key: 'Cache-Control', value: PWA_SW_CACHE_CONTROL }],
    },
    {
      source: STUDIO_VCARD_PATH,
      headers: studioVcardHeaders(),
    },
    { source: '/api/auth/:path*', headers: noStore },
    { source: '/api/studio/:path*', headers: noStore },
    { source: '/api/public/:path*', headers: noStore },
    { source: '/api/invite/:path*', headers: noStore },
    { source: '/api/referrals', headers: noStore },
    { source: '/api/referrals/:path*', headers: noStore },
    { source: '/api/sets/:path*', headers: noStore },
    { source: '/api/twilio/:path*', headers: noStore },
    { source: '/login', headers: noStore },
    { source: '/login/:path*', headers: noStore },
    { source: '/studio', headers: noStore },
    { source: '/studio/:path*', headers: noStore },
    { source: '/my-nails', headers: noStore },
    { source: '/my-nails/:path*', headers: noStore },
  ]
}

export function applyPrivateNoStore(headers: Headers): void {
  headers.set('Cache-Control', PWA_PRIVATE_CACHE_CONTROL)
  const vary = headers.get('Vary')
  if (!vary) {
    headers.set('Vary', 'Cookie')
    return
  }
  if (!vary.toLowerCase().split(',').map((part) => part.trim()).includes('cookie')) {
    headers.set('Vary', `${vary}, Cookie`)
  }
}

export function shouldApplyApiNoStore(pathname: string): boolean {
  return apiPathNeedsPrivateCache(pathname)
}
