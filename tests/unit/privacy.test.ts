import { describe, expect, it } from 'vitest'
import { assertNoPii, findPiiLeaks, looksLikeStreetAddress, toPublicLookbookSet, toPublicReceipt, toPublicShareSet } from '../../src/lib/privacy'

const sample = {
  id: 12,
  title: 'Peach Glass Almonds',
  shape: 'Almond',
  length: 'Medium',
  technique: 'Gel-X',
  colorTags: [{ tag: 'peachy' }],
  vibeTags: [{ tag: 'glossy' }],
  tags: ['pastel'],
  durationMinutes: 90,
  completedAt: '2026-12-20T00:00:00.000Z',
  leiselsPick: true,
  featuredInLookbook: true,
  priceCents: 6500,
  tipCents: 1000,
  receiptShareToken: 'share-token-value-123456',
  notes: 'Private studio note',
  client: {
    displayName: 'Avery Lane',
    email: 'avery@example.com',
    phone: '+15555550101',
  },
  photos: [{ url: '/api/media/file/demo.png', alt: 'Peach set' }],
  detailStripImage: { url: '/api/media/file/strip.png', alt: 'Close-up nail strip' },
}

describe('public privacy sanitizers', () => {
  it('strips client PII from lookbook payloads', () => {
    const publicSet = toPublicLookbookSet(sample)
    expect(publicSet.title).toBe('Peach Glass Almonds')
    expect(findPiiLeaks(publicSet)).toEqual([])
    expect(JSON.stringify(publicSet)).not.toContain('avery@example.com')
    expect(JSON.stringify(publicSet)).not.toContain('+15555550101')
    expect(JSON.stringify(publicSet)).not.toContain('Avery Lane')
    expect(JSON.stringify(publicSet)).not.toContain('Private studio note')
    expect(JSON.stringify(publicSet)).not.toContain('tipCents')
  })

  it('keeps receipt cards free of phone, email, and address fields', () => {
    const receipt = toPublicReceipt(sample, 'Oil your cuticles.')
    assertNoPii(receipt, 'receipt')
    expect(receipt.priceCents).toBe(6500)
    expect(JSON.stringify(receipt)).not.toContain('example.com')
    expect(JSON.stringify(receipt)).not.toContain('Private studio note')
    expect(JSON.stringify(receipt)).not.toContain('tipCents')
    expect(JSON.stringify(receipt)).not.toContain('1000')
  })

  it('keeps lookbook payloads usable when optional set details are missing', () => {
    const publicSet = toPublicLookbookSet({
      ...sample,
      shape: null,
      length: null,
      technique: null,
      durationMinutes: null,
      photos: [],
      detailStripImage: null,
    })
    expect(publicSet.shape).toBe('')
    expect(publicSet.photos).toEqual([])
    expect(publicSet.detailStrip).toBeNull()
    expect(findPiiLeaks(publicSet)).toEqual([])
  })

  it('keeps a saved close-up strip on public lookbook payloads', () => {
    const publicSet = toPublicLookbookSet(sample)
    expect(publicSet.detailStrip?.url).toBe('/api/media/file/strip.png')
    expect(findPiiLeaks(publicSet)).toEqual([])
  })

  it('strips prices and notes from public share payloads', () => {
    const shared = toPublicShareSet(sample)
    expect(shared.title).toBe('Peach Glass Almonds')
    expect(JSON.stringify(shared)).not.toContain('6500')
    expect(JSON.stringify(shared)).not.toContain('Private studio note')
  })

  it('flags street-address-like copy', () => {
    expect(looksLikeStreetAddress('123 Rose Street')).toBe(true)
    expect(looksLikeStreetAddress('Leisel Rose studio')).toBe(false)
  })
})
