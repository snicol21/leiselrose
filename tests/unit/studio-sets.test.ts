import { describe, expect, it } from 'vitest'
import {
  centsToDollarsInput,
  clientHistoryMetrics,
  dollarsToCents,
  fromDateInputValue,
  isTagsOnlyPatch,
  movePhoto,
  parseSetUpdate,
  reorderPhotoIds,
  toDateInputValue,
} from '../../src/lib/studio-sets'

describe('studio set editing helpers', () => {
  it('converts dollar amounts to cents', () => {
    expect(dollarsToCents('65.50')).toBe(6550)
    expect(dollarsToCents(10)).toBe(1000)
    expect(dollarsToCents('')).toBe(0)
    expect(dollarsToCents('-1')).toBeNull()
    expect(centsToDollarsInput(6550)).toBe('65.50')
  })

  it('keeps visit dates on the chosen calendar day', () => {
    expect(fromDateInputValue('2026-12-24')).toBe('2026-12-24T12:00:00.000Z')
    expect(toDateInputValue('2026-12-24T12:00:00.000Z')).toBe('2026-12-24')
    expect(fromDateInputValue('Dec 24')).toBeNull()
  })

  it('parses a full set update and rejects unknown tags or clients', () => {
    const parsed = parseSetUpdate({
      title: 'Peach Glass Almonds',
      notes: 'Soft glam',
      paymentNotes: 'Charged $65, tip $10',
      completedAt: '2026-12-20',
      shape: 'Almond',
      length: 'Medium',
      technique: 'Gel-X',
      tags: ['christmas', 'pastel'],
      featuredInLookbook: true,
      clientId: 12,
      price: '75',
    })
    expect(parsed.error).toBeUndefined()
    expect(parsed.data?.priceCents).toBe(7500)
    expect(parsed.data?.clientId).toBe(12)
    expect(parsed.data?.tags).toEqual(['christmas', 'pastel'])

    expect(parseSetUpdate({ title: '', completedAt: '2026-12-20', tags: [] }).error).toMatch(/title/)
    expect(parseSetUpdate({ title: 'Set', completedAt: '2026-12-20', tags: ['not-a-tag'] }).data?.tags).toEqual([])
    expect(parseSetUpdate({ title: 'Set', completedAt: '2026-12-20', tags: [], shape: 'Nope' }).error).toMatch(/shape/)
  })

  it('treats a tags-only patch as the existing studio tag editor payload', () => {
    expect(isTagsOnlyPatch({ tags: ['chrome'] })).toBe(true)
    expect(isTagsOnlyPatch({ tags: ['chrome'], title: 'Set' })).toBe(false)
  })

  it('reorders photos and can promote a cover image', () => {
    expect(reorderPhotoIds([1, 2, 3], [3, 1, 2])).toEqual([3, 1, 2])
    expect(reorderPhotoIds([1, 2, 3], [1, 2])).toBeNull()
    expect(movePhoto([1, 2, 3], 3, 'cover')).toEqual([3, 1, 2])
    expect(movePhoto([1, 2, 3], 2, 'left')).toEqual([2, 1, 3])
  })

  it('summarizes a client visit history', () => {
    expect(
      clientHistoryMetrics([
        { completedAt: '2026-12-01T12:00:00.000Z', priceCents: 4000 },
        { completedAt: '2026-12-20T12:00:00.000Z', priceCents: 6500 },
      ]),
    ).toEqual({
      totalVisits: 2,
      totalReceivedCents: 10500,
      lastVisitAt: '2026-12-20T12:00:00.000Z',
    })
  })
})
