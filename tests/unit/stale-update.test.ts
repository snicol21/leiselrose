import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { updatedAtMatches } from '../../src/lib/stale-update'

const ROOT = path.resolve(__dirname, '../..')

describe('stale studio updates', () => {
  it('accepts the same updatedAt value and rejects missing or older stamps', () => {
    expect(updatedAtMatches('2026-12-27T12:00:00.000Z', '2026-12-27T12:00:00.000Z')).toBe(true)
    expect(updatedAtMatches('2026-12-27T12:00:00.000Z', '2026-12-27T12:00:01.000Z')).toBe(false)
    expect(updatedAtMatches('2026-12-27T12:00:00.000Z', '')).toBe(false)
    expect(updatedAtMatches('2026-12-27T12:00:00.000Z', undefined)).toBe(false)
  })

  it('requires client and set edits to send the loaded updatedAt stamp', () => {
    const clients = readFileSync(path.join(ROOT, 'src/components/ClientsManager.tsx'), 'utf8')
    const clientRoute = readFileSync(path.join(ROOT, 'src/app/(frontend)/api/studio/clients/[id]/route.ts'), 'utf8')
    const setForm = readFileSync(path.join(ROOT, 'src/components/EditSetForm.tsx'), 'utf8')
    const setRoute = readFileSync(path.join(ROOT, 'src/app/(frontend)/api/studio/sets/[id]/route.ts'), 'utf8')
    expect(clients).toContain('updatedAt: client.updatedAt')
    expect(clientRoute).toContain('STALE_CLIENT_UPDATE_ERROR')
    expect(clientRoute).toContain('withLockedRows')
    expect(setForm).toContain('updatedAt,')
    expect(setRoute).toContain('STALE_SET_UPDATE_ERROR')
    expect(setRoute).toContain('withLockedRows')
  })
})
