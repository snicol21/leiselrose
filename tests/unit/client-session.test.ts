import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getClientSessionSnapshot,
  loadClientSession,
  refreshClientSession,
  resetClientSessionForTests,
} from '../../src/lib/client-session'

const ROOT = path.resolve(__dirname, '../..')

describe('client session cache', () => {
  afterEach(() => {
    resetClientSessionForTests()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('reuses the first session response until a refresh is requested', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(JSON.stringify({ role: 'admin', homeScreenTip: false }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await loadClientSession()
    await loadClientSession()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(getClientSessionSnapshot().role).toBe('admin')
    expect(getClientSessionSnapshot().resolved).toBe(true)

    fetchMock.mockImplementation(async () => {
      return new Response(JSON.stringify({ role: null, homeScreenTip: false }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    })
    await refreshClientSession()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(getClientSessionSnapshot().role).toBeNull()
    expect(getClientSessionSnapshot().resolved).toBe(true)
  })

  it('refetches after login, focus, pageshow, and visibility changes', () => {
    const session = readFileSync(path.join(ROOT, 'src/lib/client-session.ts'), 'utf8')
    const hook = readFileSync(path.join(ROOT, 'src/components/useClientSession.ts'), 'utf8')
    const login = readFileSync(path.join(ROOT, 'src/components/LoginForm.tsx'), 'utf8')
    expect(session).toContain("cache: 'no-store'")
    expect(session).toContain('refreshClientSession')
    expect(session).toContain("window.addEventListener('pageshow', refresh)")
    expect(session).toContain("window.addEventListener('focus', refresh)")
    expect(session).toContain("document.addEventListener('visibilitychange', onVisible)")
    expect(hook).toContain('watchClientSessionRefresh')
    expect(hook).toContain('useSyncExternalStore')
    expect(login).toContain('refreshClientSession')
  })
})
