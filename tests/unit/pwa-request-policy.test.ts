import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  PWA_CACHE_VERSION,
  PWA_PRECACHE_URLS,
  PWA_PRIVATE_CACHE_CONTROL,
  PWA_SW_CACHE_CONTROL,
  apiPathNeedsPrivateCache,
  isHashedStaticAsset,
  isLaunchDocument,
  isMediaPath,
  isPrivateAppPath,
  isRangeRequest,
  isRscRequest,
  shouldBypassServiceWorker,
  shouldCacheFirstStatic,
  shouldNetworkOnly,
} from '../../src/lib/pwa-request-policy'
import { pwaConfigHeaders, shouldApplyApiNoStore } from '../../src/lib/pwa-cache-headers'
import { isChunkLoadError, shouldReloadForChunkError } from '../../src/lib/chunk-load-recovery'
import { shouldRegisterServiceWorker } from '../../src/lib/pwa-service-worker'

const ROOT = path.resolve(__dirname, '../..')

function request(url: string, init?: { headers?: Record<string, string>; mode?: string; destination?: string; method?: string }) {
  const headers = new Headers(init?.headers)
  return {
    url,
    method: init?.method ?? 'GET',
    mode: init?.mode,
    destination: init?.destination,
    headers,
  }
}

describe('PWA request policy', () => {
  it('never intercepts range requests or unsafe methods', () => {
    const ranged = request('https://leiselrose.com/api/media/file/clip.mp4', {
      headers: { Range: 'bytes=0-1' },
    })
    expect(isRangeRequest(ranged)).toBe(true)
    expect(shouldBypassServiceWorker(ranged)).toBe(true)
    expect(shouldBypassServiceWorker(request('https://leiselrose.com/lookbook', { method: 'POST' }))).toBe(
      true,
    )
  })

  it('treats documents, RSC, API, studio, login, and media as network-only', () => {
    const origin = 'https://leiselrose.com'
    expect(
      isLaunchDocument(request(`${origin}/`, { mode: 'navigate', destination: 'document' }), new URL(`${origin}/`)),
    ).toBe(true)
    expect(
      shouldNetworkOnly(request(`${origin}/`, { mode: 'navigate', destination: 'document' }), new URL(`${origin}/`)),
    ).toBe(false)
    expect(
      shouldNetworkOnly(request(`${origin}/lookbook`, { mode: 'navigate', destination: 'document' }), new URL(`${origin}/lookbook`)),
    ).toBe(true)
    expect(
      shouldNetworkOnly(
        request(`${origin}/lookbook?_rsc=1`, { headers: { RSC: '1', Accept: 'text/x-component' } }),
        new URL(`${origin}/lookbook?_rsc=1`),
      ),
    ).toBe(true)
    expect(isRscRequest(request(`${origin}/`, { headers: { 'Next-Router-State-Tree': '[]' } }), new URL(`${origin}/`))).toBe(
      true,
    )
    expect(isPrivateAppPath('/studio/sets')).toBe(true)
    expect(isPrivateAppPath('/my-nails')).toBe(true)
    expect(isPrivateAppPath('/login')).toBe(true)
    expect(isPrivateAppPath('/api/public/lookbook')).toBe(true)
    expect(isMediaPath('/api/media/file/clip.mp4')).toBe(true)
    expect(
      shouldNetworkOnly(request(`${origin}/api/media/file/clip.mp4`), new URL(`${origin}/api/media/file/clip.mp4`)),
    ).toBe(true)
    expect(shouldCacheFirstStatic(request(`${origin}/lookbook`, { mode: 'navigate' }), new URL(`${origin}/lookbook`))).toBe(
      false,
    )
  })

  it('allows cache-first only for hashed Next static assets', () => {
    const url = new URL('https://leiselrose.com/_next/static/immutable/chunks/app.js')
    expect(isHashedStaticAsset(url.pathname)).toBe(true)
    expect(shouldCacheFirstStatic(request(url.href), url)).toBe(true)
    expect(shouldCacheFirstStatic(request(url.href, { headers: { RSC: '1' } }), url)).toBe(false)
  })

  it('keeps API JSON private while leaving media file caching alone', () => {
    expect(apiPathNeedsPrivateCache('/api/public/lookbook')).toBe(true)
    expect(apiPathNeedsPrivateCache('/api/studio/activity')).toBe(true)
    expect(apiPathNeedsPrivateCache('/api/media/file/clip.mp4')).toBe(false)
    expect(shouldApplyApiNoStore('/api/media/file/clip.mp4')).toBe(false)
    expect(PWA_PRIVATE_CACHE_CONTROL).toContain('no-store')
    expect(PWA_SW_CACHE_CONTROL).toContain('no-store')
  })
})

describe('PWA shell files', () => {
  it('ships a versioned service worker that refuses HTML, RSC, API, and Range caching', () => {
    const sw = readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8')
    expect(sw).toContain(PWA_CACHE_VERSION)
    expect(sw).toContain('skipWaiting')
    expect(sw).toContain('clients.claim')
    expect(sw).toContain("url.pathname === '/sw.js'")
    expect(sw).toContain('isRangeRequest')
    expect(sw).toContain('if (isRangeRequest(request)) return')
    expect(sw).toContain('/offline.html')
    expect(sw).toContain('STATIC_CACHE_LIMIT')
    expect(sw).toContain('shouldNetworkOnly')
    expect(sw).toContain('networkFirstLaunch')
    expect(sw).toContain('LAUNCH_NETWORK_TIMEOUT_MS = 3000')
    expect(sw).toContain("LAUNCH_DOCUMENT = '/'")
    expect(sw).not.toContain('staleWhileRevalidateLaunch')
    for (const url of PWA_PRECACHE_URLS) {
      expect(sw).toContain(url)
    }
    expect(readFileSync(path.join(ROOT, 'public/offline.html'), 'utf8')).toContain('You are offline')
  })

  it('registers the worker from the shared layout and recovers from chunk load failures', () => {
    const layout = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')
    const manifest = readFileSync(path.join(ROOT, 'src/app/manifest.ts'), 'utf8')
    const nextConfig = readFileSync(path.join(ROOT, 'next.config.ts'), 'utf8')
    expect(layout).toContain('<ServiceWorkerRegister />')
    expect(layout).toContain('<ChunkLoadRecovery />')
    expect(layout).toContain('<BuildSkewRecovery />')
    expect(layout).toContain('APP_BUILD_META_NAME')
    expect(layout).toContain('<RoutePaintRecovery />')
    expect(layout).toContain('<OfflineBanner />')
    expect(manifest).toContain("id: '/'")
    expect(manifest).toContain("scope: '/'")
    expect(nextConfig).toContain('pwaConfigHeaders')
    expect(pwaConfigHeaders().some((entry) => entry.source === '/sw.js')).toBe(true)
    const loginHeaders = pwaConfigHeaders().find((entry) => entry.source === '/login')
    expect(loginHeaders?.headers).toEqual(
      expect.arrayContaining([
        { key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' },
        { key: 'Vary', value: 'Cookie' },
      ]),
    )
    expect(shouldRegisterServiceWorker(true, 'production')).toBe(true)
    expect(shouldRegisterServiceWorker(true, 'development')).toBe(false)
  })
})

describe('chunk load recovery', () => {
  it('reloads once for stale Next chunks and ignores unrelated errors', () => {
    expect(isChunkLoadError({ name: 'ChunkLoadError', message: 'Loading chunk 12 failed' })).toBe(true)
    expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module'))).toBe(true)
    expect(isChunkLoadError(new Error('network down'))).toBe(false)
    expect(shouldReloadForChunkError({ name: 'ChunkLoadError', message: 'Loading chunk 12 failed' }, false)).toBe(
      true,
    )
    expect(shouldReloadForChunkError({ name: 'ChunkLoadError', message: 'Loading chunk 12 failed' }, true)).toBe(
      false,
    )
  })
})
