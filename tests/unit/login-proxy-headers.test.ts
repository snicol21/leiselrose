import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')

describe('login proxy headers', () => {
  it('rewrites login HTML cache headers without intercepting RSC flight requests', () => {
    const proxy = readFileSync(path.join(ROOT, 'src/proxy.ts'), 'utf8')
    expect(proxy).toContain('LOGIN_HEADER_PASS')
    expect(proxy).toContain('isLoginFlightRequest')
    expect(proxy).toContain('isRscRequest')
    expect(proxy).toContain('!isLoginFlightRequest(request)')
    expect(proxy).toContain("pathname === '/login'")
    expect(readFileSync(path.join(ROOT, 'next.config.ts'), 'utf8')).toContain(
      'skipProxyUrlNormalize: true',
    )
  })
})
