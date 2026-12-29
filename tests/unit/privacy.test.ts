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
  photos: [
    {
      url: '/api/media/file/demo.png',
      alt: 'Peach set',
      sizes: {
        card: { url: '/api/media/file/demo-900x1200.png' },
        thumb: { url: '/api/media/file/demo-480x640.png' },
      },
    },
  ],
}

describe('public privacy sanitizers', () => {
  it('strips client PII from lookbook payloads', () => {
    const publicSet = toPublicLookbookSet(sample)
    expect(publicSet.title).toBe('Peach Glass Almonds')
    expect(publicSet.photos[0]?.cardUrl).toBe('/api/media/file/demo-900x1200.png')
    expect(publicSet.photos[0]?.thumbUrl).toBe('/api/media/file/demo-480x640.png')
    expect(publicSet.photos[0]?.blurDataURL).toBeNull()
    expect(publicSet.photos[0]?.dominantColor).toBeNull()
    expect(findPiiLeaks(publicSet)).toEqual([])
    expect(JSON.stringify(publicSet)).not.toContain('avery@example.com')
    expect(JSON.stringify(publicSet)).not.toContain('+15555550101')
    expect(JSON.stringify(publicSet)).not.toContain('Avery Lane')
    expect(JSON.stringify(publicSet)).not.toContain('Private studio note')
    expect(JSON.stringify(publicSet)).not.toContain('tipCents')
  })

  it('attaches a sibling still as the lookbook poster for a video-first set', () => {
    const publicSet = toPublicLookbookSet({
      ...sample,
      photos: [
        {
          url: '/api/media/file/clip.mp4',
          mimeType: 'video/mp4',
          filename: 'clip.mp4',
          alt: 'Clip',
        },
        {
          url: '/api/media/file/clip-poster.jpg',
          mimeType: 'image/jpeg',
          filename: 'clip-poster.jpg',
          alt: 'Poster',
          sizes: {
            card: { url: '/api/media/file/clip-poster-900x1200.jpg' },
            thumb: { url: '/api/media/file/clip-poster-480x640.jpg' },
          },
        },
      ],
    })
    expect(publicSet.photos[0]?.cardUrl).toBe('/api/media/file/clip-poster-900x1200.jpg')
    expect(publicSet.photos[0]?.thumbUrl).toBe('/api/media/file/clip-poster-480x640.jpg')
  })

  it('keeps clip rendition fields on public lookbook photos', () => {
    const publicSet = toPublicLookbookSet({
      ...sample,
      photos: [
        {
          url: '/api/media/file/clip.mp4',
          mimeType: 'video/mp4',
          filename: 'clip.mp4',
          alt: 'Clip',
          renditionUrl: '/api/media/file/clip-rendition.mp4',
          renditionFilename: 'clip-rendition.mp4',
          renditionFilesize: 1200,
          renditionWidth: 1080,
          renditionHeight: 608,
        },
      ],
    })
    expect(publicSet.photos[0]?.url).toBe('/api/media/file/clip.mp4')
    expect(publicSet.photos[0]?.renditionUrl).toBe('/api/media/file/clip-rendition.mp4')
    expect(publicSet.photos[0]?.renditionFilesize).toBe(1200)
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
      photos: [],
    })
    expect(publicSet.shape).toBe('')
    expect(publicSet.photos).toEqual([])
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
