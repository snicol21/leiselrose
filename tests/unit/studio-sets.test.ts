import { describe, expect, it } from 'vitest'
import {
  centsToDollarsInput,
  clientHistoryMetrics,
  dollarsToCents,
  freeformTagsOf,
  fromDateInputValue,
  isLookbookOnlyPatch,
  isTagsOnlyPatch,
  joinFreeformTags,
  parseFreeformTags,
  parseLookbookOnlyPatch,
  parseSetUpdate,
  parseTagsOnlyPatch,
  reorderPhotoIds,
  toDateInputValue,
  todayLocalDateInputValue,
} from '../../src/lib/studio-sets'
import { receiptSmsBlockReason } from '../../src/lib/receipt-sms'

describe('studio set editing helpers', () => {
  it('converts dollar amounts to cents', () => {
    expect(dollarsToCents('65.50')).toBe(6550)
    expect(dollarsToCents(10)).toBe(1000)
    expect(dollarsToCents('')).toBe(0)
    expect(dollarsToCents('-1')).toBeNull()
    expect(centsToDollarsInput(6550)).toBe('65.50')
    expect(centsToDollarsInput(0)).toBe('')
    expect(centsToDollarsInput(null)).toBe('')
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
      completedAt: '2026-12-20',
      shape: 'Almond',
      length: 'Medium',
      technique: 'Gel-X',
      tags: ['christmas', 'pastel'],
      featuredInLookbook: true,
      clientId: 12,
      price: '65',
      tip: '10',
    })
    expect(parsed.error).toBeUndefined()
    expect(parsed.data?.priceCents).toBe(6500)
    expect(parsed.data?.tipCents).toBe(1000)
    expect(parsed.data?.clientId).toBe(12)
    expect(parsed.data?.tags).toEqual(['christmas', 'pastel'])
    expect(parsed.data?.colorTags).toEqual([])
    expect(parsed.data?.vibeTags).toEqual([])

    expect(parseSetUpdate({ title: '', completedAt: '2026-12-20', tags: [] }).error).toMatch(/title/)
    expect(parseSetUpdate({ title: 'Set', completedAt: '2026-12-20', tags: ['not-a-tag'] }).data?.tags).toEqual([])
    expect(parseSetUpdate({ title: 'Set', completedAt: '2026-12-20', tags: [], shape: 'Nope' }).error).toMatch(/shape/)
    expect(parseSetUpdate({ title: 'Set', completedAt: '2026-12-20', tags: [], technique: 'Acrylic' }).error).toMatch(
      /technique/,
    )
  })

  it('treats a tags-only patch as the existing studio tag editor payload', () => {
    expect(isTagsOnlyPatch({ tags: ['chrome'] })).toBe(true)
    expect(isTagsOnlyPatch({ tags: ['chrome'], colorTags: ['peachy'], vibeTags: ['glossy'] })).toBe(true)
    expect(isTagsOnlyPatch({ colorTags: ['peachy'] })).toBe(true)
    expect(isTagsOnlyPatch({ tags: ['chrome'], title: 'Set' })).toBe(false)
    expect(isTagsOnlyPatch({})).toBe(false)
    expect(parseTagsOnlyPatch({ tags: ['chrome'], colorTags: 'peachy, chrome', vibeTags: ['glossy'] }).data).toEqual({
      tags: ['chrome'],
      colorTags: [{ tag: 'peachy' }, { tag: 'chrome' }],
      vibeTags: [{ tag: 'glossy' }],
    })
    expect(parseTagsOnlyPatch({ tags: 'chrome' }).error).toMatch(/studio tags/)
  })

  it('accepts a lookbook-only patch and rejects mixed or non-boolean payloads', () => {
    expect(isLookbookOnlyPatch({ featuredInLookbook: true })).toBe(true)
    expect(isLookbookOnlyPatch({ featuredInLookbook: false })).toBe(true)
    expect(isLookbookOnlyPatch({ featuredInLookbook: true, title: 'Set' })).toBe(false)
    expect(isLookbookOnlyPatch({ tags: ['chrome'] })).toBe(false)
    expect(isLookbookOnlyPatch({})).toBe(false)
    expect(parseLookbookOnlyPatch({ featuredInLookbook: true }).data).toEqual({ featuredInLookbook: true })
    expect(parseLookbookOnlyPatch({ featuredInLookbook: false }).data).toEqual({ featuredInLookbook: false })
    expect(parseLookbookOnlyPatch({ featuredInLookbook: 'on' }).error).toMatch(/Lookbook/)
  })

  it('reorders photos and can promote a cover image', () => {
    expect(reorderPhotoIds([1, 2, 3], [3, 1, 2])).toEqual([3, 1, 2])
    expect(reorderPhotoIds([1, 2, 3], [1, 2])).toBeNull()
  })

  it('parses color and vibe tags from strings or arrays', () => {
    expect(parseFreeformTags('peachy, chrome, cherry')).toEqual([
      { tag: 'peachy' },
      { tag: 'chrome' },
      { tag: 'cherry' },
    ])
    expect(parseFreeformTags(['glossy', { tag: 'soft glam' }])).toEqual([{ tag: 'glossy' }, { tag: 'soft glam' }])
    expect(freeformTagsOf([{ tag: 'peachy' }, { tag: '  chrome ' }])).toEqual(['peachy', 'chrome'])
    expect(joinFreeformTags(['glossy', 'soft glam'])).toBe('glossy, soft glam')

    const parsed = parseSetUpdate({
      title: 'Peach Glass Almonds',
      completedAt: '2026-12-20',
      tags: ['pastel'],
      colorTags: 'peachy, chrome',
      vibeTags: 'glossy, soft glam',
    })
    expect(parsed.data?.colorTags).toEqual([{ tag: 'peachy' }, { tag: 'chrome' }])
    expect(parsed.data?.vibeTags).toEqual([{ tag: 'glossy' }, { tag: 'soft glam' }])
  })

  it('defaults the log date to the local calendar day', () => {
    expect(todayLocalDateInputValue(new Date('2026-12-26T06:15:00.000Z'))).toBe('2026-12-25')
    expect(todayLocalDateInputValue(new Date('2027-01-01T03:30:00.000Z'))).toBe('2026-12-31')
  })

  it('blocks receipt SMS when a client has no phone or has opted out', () => {
    expect(receiptSmsBlockReason(null)).toMatch(/client/)
    expect(receiptSmsBlockReason({ phone: null, smsOptIn: true })).toMatch(/phone/)
    expect(receiptSmsBlockReason({ phone: '+15555550100', smsOptIn: true, smsOptedOutAt: '2026-12-01' })).toMatch(
      /opted out/,
    )
    expect(receiptSmsBlockReason({ phone: '+15555550100', smsOptIn: true, smsOptedOutAt: null })).toBeNull()
  })

  it('summarizes a client visit history', () => {
    expect(
      clientHistoryMetrics([
        { completedAt: '2026-12-01T12:00:00.000Z', priceCents: 4000, tipCents: 500 },
        { completedAt: '2026-12-20T12:00:00.000Z', priceCents: 6500, tipCents: 1000 },
      ]),
    ).toEqual({
      totalVisits: 2,
      totalReceivedCents: 12000,
      lastVisitAt: '2026-12-20T12:00:00.000Z',
    })
  })
})
