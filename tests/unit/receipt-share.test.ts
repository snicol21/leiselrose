import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { nextReceiptShareToken } from '../../src/lib/receipt-share'

const ROOT = path.resolve(__dirname, '../..')

describe('receipt share tokens', () => {
  it('keeps the existing token when the client stays the same', () => {
    expect(
      nextReceiptShareToken({
        incomingToken: null,
        existingToken: 'existing-receipt-token-value',
        previousClientId: 4,
        nextClient: 4,
        clientChanged: true,
      }),
    ).toBe('existing-receipt-token-value')
  })

  it('rotates the token when a set moves to another client', () => {
    const rotated = nextReceiptShareToken({
      incomingToken: null,
      existingToken: 'existing-receipt-token-value',
      previousClientId: 4,
      nextClient: 9,
      clientChanged: true,
    })
    expect(rotated).not.toBe('existing-receipt-token-value')
    expect(rotated.length).toBeGreaterThanOrEqual(16)
  })

  it('creates a token for a new set and wires rotation into nail set saves', () => {
    expect(
      nextReceiptShareToken({
        incomingToken: null,
        existingToken: null,
        previousClientId: null,
        nextClient: null,
        clientChanged: false,
      }).length,
    ).toBeGreaterThanOrEqual(16)

    const collection = readFileSync(path.join(ROOT, 'src/collections/NailSets.ts'), 'utf8')
    expect(collection).toContain('nextReceiptShareToken')
    expect(collection).toContain('clientChanged')
  })
})
