import { describe, expect, it } from 'vitest'
import { findPiiLeaks, shareSetLeaksPrivateData, toPublicShareSet } from '../../src/lib/privacy'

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
  receiptShareToken: 'share-token-value-123456',
  notes: 'Private studio note',
  paymentNotes: 'Charged $65, tip $10',
  client: {
    displayName: 'Avery Lane',
    email: 'avery@example.com',
    phone: '+15555550101',
  },
  photos: [{ url: '/api/media/file/demo.png', alt: 'Peach set' }],
}

describe('public share set privacy', () => {
  it('keeps share payloads free of client identity, prices, and private notes', () => {
    const shared = toPublicShareSet(sample)
    expect(shared.title).toBe('Peach Glass Almonds')
    expect(shared.sharePath).toBe('/sets/12')
    expect(findPiiLeaks(shared)).toEqual([])
    expect(shareSetLeaksPrivateData(shared, [
      'Avery Lane',
      'avery@example.com',
      '+15555550101',
      '6500',
      '$65',
      'Charged $65',
      'tip $10',
      'Private studio note',
      'paymentNotes',
      'priceCents',
    ])).toEqual([])
    expect(JSON.stringify(shared)).not.toMatch(/price|tip|payment|client|phone|email/i)
  })
})
