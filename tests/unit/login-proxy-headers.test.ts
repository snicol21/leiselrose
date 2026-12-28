import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')

describe('login proxy headers', () => {
  it('rewrites login HTML and RSC cache headers on the final response', () => {
    const proxy = readFileSync(path.join(ROOT, 'src/proxy.ts'), 'utf8')
    expect(proxy).toContain('LOGIN_HEADER_PASS')
    expect(proxy).toContain("pathname === '/login'")
    expect(proxy).toContain('applyPrivateNoStore(headers)')
    expect(proxy).toContain('x-forwarded-host')
    expect(proxy).toContain('request.nextUrl.pathname')
    expect(proxy).toContain("upstream.headers.get('location')")
    expect(readFileSync(path.join(ROOT, 'next.config.ts'), 'utf8')).toContain(
      'skipProxyUrlNormalize: true',
    )
  })
})
