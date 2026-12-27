import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { defaultPostLoginPath, safeInternalPath } from '../../src/lib/safe-path'

const ROOT = path.resolve(__dirname, '../..')

describe('post-login next path', () => {
  it('allows same-origin relative paths and falls back for open redirects', () => {
    expect(safeInternalPath('/studio', '/my-nails')).toBe('/studio')
    expect(safeInternalPath('/my-nails?ref=1', '/studio')).toBe('/my-nails?ref=1')
    expect(safeInternalPath('https://evil.example', '/studio')).toBe('/studio')
    expect(safeInternalPath('//evil.example', '/studio')).toBe('/studio')
    expect(safeInternalPath('/\\evil.example', '/studio')).toBe('/studio')
    expect(safeInternalPath('/studio\\@evil', '/my-nails')).toBe('/my-nails')
    expect(safeInternalPath('/%2F%2Fevil.example', '/studio')).toBe('/studio')
    expect(safeInternalPath('/studio\n/evil', '/my-nails')).toBe('/my-nails')
    expect(safeInternalPath('', '/my-nails')).toBe('/my-nails')
    expect(safeInternalPath(null, '/studio')).toBe('/studio')
  })

  it('keeps the default staff and client landing routes', () => {
    expect(defaultPostLoginPath('admin')).toBe('/studio')
    expect(defaultPostLoginPath('co_admin')).toBe('/studio')
    expect(defaultPostLoginPath('client')).toBe('/my-nails')
  })

  it('wires LoginForm through the safe next-path helper', () => {
    const loginForm = readFileSync(path.join(ROOT, 'src/components/LoginForm.tsx'), 'utf8')
    expect(loginForm).toContain('safeInternalPath(searchParams.get(\'next\'), fallback)')
    expect(loginForm).not.toContain('router.push(next)')
  })
})
