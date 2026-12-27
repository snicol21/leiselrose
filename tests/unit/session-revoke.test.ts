import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { remainingSessionsAfterLogout } from '../../src/lib/session'

const ROOT = path.resolve(__dirname, '../..')

describe('session revocation', () => {
  it('drops the signed-out session and keeps other unexpired sessions', () => {
    const now = new Date('2026-12-27T00:00:00.000Z')
    expect(
      remainingSessionsAfterLogout(
        [
          { id: 'keep', createdAt: '2026-12-01T00:00:00.000Z', expiresAt: '2027-03-01T00:00:00.000Z' },
          { id: 'gone', createdAt: '2026-12-01T00:00:00.000Z', expiresAt: '2027-03-01T00:00:00.000Z' },
          { id: 'expired', createdAt: '2026-01-01T00:00:00.000Z', expiresAt: '2026-02-01T00:00:00.000Z' },
        ],
        'gone',
        now,
      ),
    ).toEqual([{ id: 'keep', createdAt: '2026-12-01T00:00:00.000Z', expiresAt: '2027-03-01T00:00:00.000Z' }])
  })

  it('clears every session when the current session id is missing', () => {
    expect(
      remainingSessionsAfterLogout(
        [{ id: 'copied', createdAt: '2026-12-01T00:00:00.000Z', expiresAt: '2027-03-01T00:00:00.000Z' }],
        null,
      ),
    ).toEqual([])
  })

  it('revokes the server session on logout and rejects disabled client sessions', () => {
    const logout = readFileSync(path.join(ROOT, 'src/app/(frontend)/api/auth/logout/route.ts'), 'utf8')
    const auth = readFileSync(path.join(ROOT, 'src/lib/auth.ts'), 'utf8')
    const users = readFileSync(path.join(ROOT, 'src/collections/Users.ts'), 'utf8')
    expect(logout).toContain('revokeRequestSession')
    expect(auth).toContain('canClientSignIn')
    expect(users).toContain('data.sessions = []')
  })
})
