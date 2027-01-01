import { readFileSync } from 'node:fs'
import path from 'node:path'
import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { headersForDecodedProxyBody } from '../../src/lib/decoded-proxy-headers'

const ROOT = path.resolve(__dirname, '../..')

describe('login proxy headers', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('rewrites login HTML cache headers without intercepting RSC flight requests', () => {
    const proxy = readFileSync(path.join(ROOT, 'src/proxy.ts'), 'utf8')
    expect(proxy).toContain('LOGIN_HEADER_PASS')
    expect(proxy).toContain('isLoginFlightRequest')
    expect(proxy).toContain('isRscRequest')
    expect(proxy).toContain('!isLoginFlightRequest(request)')
    expect(proxy).toContain("pathname === '/login'")
    expect(proxy).toContain('signedInLoginDestination')
    expect(proxy).toContain('/api/account/session')
    expect(proxy).toContain('headersForDecodedProxyBody(upstream.headers)')
    expect(readFileSync(path.join(ROOT, 'next.config.ts'), 'utf8')).toContain(
      'skipProxyUrlNormalize: true',
    )
  })

  it('strips compression headers after fetch decodes the body', () => {
    const headers = headersForDecodedProxyBody({
      'content-type': 'text/html; charset=utf-8',
      'content-encoding': 'gzip',
      'content-length': '1234',
      'transfer-encoding': 'chunked',
      'cache-control': 'public, max-age=0',
      vary: 'Accept-Encoding',
    })
    expect(headers.get('content-encoding')).toBeNull()
    expect(headers.get('content-length')).toBeNull()
    expect(headers.get('transfer-encoding')).toBeNull()
    expect(headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(headers.get('cache-control')).toBe('public, max-age=0')
    expect(headers.get('vary')).toBe('Accept-Encoding')
  })

  it('returns decoded login HTML without claiming gzip or br', async () => {
    const html = '<!DOCTYPE html><html><body>Sign in</body></html>'
    const fetchMock = vi.fn(async () => {
      return new Response(html, {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'content-encoding': 'gzip',
          'content-length': '99',
          vary: 'Accept-Encoding',
        },
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const { proxy } = await import('../../src/proxy')
    const response = await proxy(
      new NextRequest('https://leiselrose.com/login', {
        headers: { 'accept-encoding': 'gzip, deflate, br' },
      }),
    )

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(response.status).toBe(200)
    expect(response.headers.get('content-encoding')).toBeNull()
    expect(response.headers.get('content-length')).toBeNull()
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect(await response.text()).toBe(html)
  })

  it('redirects a signed-in login request to the role destination', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/account/session')) {
        return new Response(JSON.stringify({ role: 'admin', homeScreenTip: false }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response('login', { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const { proxy } = await import('../../src/proxy')
    const response = await proxy(
      new NextRequest('https://leiselrose.com/login', {
        headers: { cookie: 'payload-token=staff-token' },
      }),
    )

    expect(response.status).toBeGreaterThanOrEqual(300)
    expect(response.status).toBeLessThan(400)
    expect(response.headers.get('location')).toBe('https://leiselrose.com/studio')
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})
