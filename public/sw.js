
const CACHE_VERSION = 'leiselrose-pwa-v4'
const SHELL_CACHE = CACHE_VERSION + '-shell'
const STATIC_CACHE = CACHE_VERSION + '-static'
const STATIC_CACHE_LIMIT = 64
const LAUNCH_DOCUMENT = '/'
const LAUNCH_NETWORK_TIMEOUT_MS = 3000
const PRECACHE_URLS = [
  '/offline.html',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/apple-touch-icon.png',
]
const PRIVATE_PATH_PREFIXES = ['/studio', '/my-nails', '/login', '/admin', '/api/']

function headerValue(request, name) {
  return request.headers.get(name) || ''
}

function isSafeMethod(method) {
  const value = String(method || 'GET').toUpperCase()
  return value === 'GET' || value === 'HEAD'
}

function isRangeRequest(request) {
  return Boolean(headerValue(request, 'range'))
}

function isRscRequest(request, url) {
  if (headerValue(request, 'rsc') === '1') return true
  if (headerValue(request, 'next-router-state-tree')) return true
  if (headerValue(request, 'next-router-prefetch')) return true
  if (url.searchParams.has('_rsc')) return true
  return headerValue(request, 'accept').includes('text/x-component')
}

function isPrivateAppPath(pathname) {
  return PRIVATE_PATH_PREFIXES.some(function (prefix) {
    return pathname === prefix.replace(/\/$/, '') || pathname.indexOf(prefix) === 0
  })
}

function isMediaPath(pathname) {
  return pathname.indexOf('/api/media/') === 0
}

function isHashedStaticAsset(pathname) {
  return pathname.indexOf('/_next/static/') === 0
}

function isDocumentNavigation(request) {
  return request.mode === 'navigate' || request.destination === 'document'
}

function isLaunchDocument(request, url) {
  return isDocumentNavigation(request) && url.pathname === LAUNCH_DOCUMENT && url.search === ''
}

function shouldNetworkOnly(request, url) {
  if (isLaunchDocument(request, url)) return false
  if (isDocumentNavigation(request)) return true
  if (isRscRequest(request, url)) return true
  if (isPrivateAppPath(url.pathname)) return true
  if (isMediaPath(url.pathname)) return true
  if (url.pathname === '/sw.js' || url.pathname === '/manifest.webmanifest') return true
  return false
}

function shouldCacheFirstStatic(request, url) {
  if (shouldNetworkOnly(request, url)) return false
  return isHashedStaticAsset(url.pathname)
}

async function trimCache(cacheName, limit) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  const extra = keys.length - limit
  if (extra <= 0) return
  for (let index = 0; index < extra; index += 1) {
    await cache.delete(keys[index])
  }
}

async function cacheFirst(request, cacheName, limit) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response && response.ok && response.type === 'basic') {
    await cache.put(request, response.clone())
    if (limit) await trimCache(cacheName, limit)
  }
  return response
}

function canCacheLaunchDocument(response) {
  if (!response || !response.ok || response.type !== 'basic') return false
  const contentType = response.headers.get('content-type') || ''
  return contentType.indexOf('text/html') !== -1
}

function launchOfflineResponse() {
  return new Response(
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="color-scheme" content="dark"><meta name="theme-color" content="#0B0A0C"><style>html,body{margin:0;min-height:100%;background:#0B0A0C;color-scheme:dark}</style></head><body style="background:#0B0A0C"></body></html>',
    {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    },
  )
}

async function fallbackLaunchDocument(cache) {
  const cached = await cache.match(LAUNCH_DOCUMENT)
  if (cached) return cached
  const fallback = await caches.match('/offline.html')
  if (fallback) return fallback
  return launchOfflineResponse()
}

async function networkFirstLaunch(request) {
  const cache = await caches.open(SHELL_CACHE)
  const networked = fetch(request).then(function (response) {
    if (canCacheLaunchDocument(response)) {
      cache.put(LAUNCH_DOCUMENT, response.clone())
    }
    return response
  })
  networked.catch(function () {
    return null
  })
  let timer = 0
  const timeout = new Promise(function (_resolve, reject) {
    timer = setTimeout(function () {
      reject(new Error('launch-timeout'))
    }, LAUNCH_NETWORK_TIMEOUT_MS)
  })
  try {
    const fresh = await Promise.race([networked, timeout])
    clearTimeout(timer)
    if (fresh) return fresh
    return fallbackLaunchDocument(cache)
  } catch (_error) {
    clearTimeout(timer)
    return fallbackLaunchDocument(cache)
  }
}

async function networkOnlyNavigation(request) {
  try {
    return await fetch(request)
  } catch (_error) {
    const fallback = await caches.match('/offline.html')
    if (fallback) return fallback
    return new Response(
      '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="color-scheme" content="dark"><meta name="theme-color" content="#0B0A0C"><style>html,body{margin:0;min-height:100%;background:#0B0A0C;color-scheme:dark}</style></head><body style="background:#0B0A0C"></body></html>',
      {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      },
    )
  }
}

async function networkOnly(request) {
  try {
    return await fetch(request)
  } catch (_error) {
    return new Response(
      '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="color-scheme" content="dark"><meta name="theme-color" content="#0B0A0C"><style>html,body{margin:0;min-height:100%;background:#0B0A0C;color-scheme:dark}</style></head><body style="background:#0B0A0C"></body></html>',
      {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      },
    )
  }
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then(function (cache) {
        return cache.addAll(PRECACHE_URLS).then(function () {
          return cache.add(LAUNCH_DOCUMENT).catch(function () {
            return undefined
          })
        })
      })
      .then(function () {
        return self.skipWaiting()
      }),
  )
})

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) {
              return key !== SHELL_CACHE && key !== STATIC_CACHE
            })
            .map(function (key) {
              return caches.delete(key)
            }),
        )
      })
      .then(function () {
        return self.clients.claim()
      }),
  )
})

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('fetch', function (event) {
  const request = event.request
  if (!isSafeMethod(request.method)) return
  if (isRangeRequest(request)) return

  let url
  try {
    url = new URL(request.url)
  } catch (_error) {
    return
  }
  if (url.origin !== self.location.origin) return

  if (isLaunchDocument(request, url)) {
    event.respondWith(networkFirstLaunch(request))
    return
  }

  if (isDocumentNavigation(request)) {
    event.respondWith(networkOnlyNavigation(request))
    return
  }

  if (shouldNetworkOnly(request, url)) {
    event.respondWith(networkOnly(request))
    return
  }

  if (PRECACHE_URLS.indexOf(url.pathname) !== -1) {
    event.respondWith(cacheFirst(request, SHELL_CACHE))
    return
  }

  if (shouldCacheFirstStatic(request, url)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE, STATIC_CACHE_LIMIT))
  }
})
