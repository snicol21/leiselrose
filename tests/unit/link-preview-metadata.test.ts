import { readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  INVITATION_OG_DESCRIPTION,
  INVITATION_OG_TITLE,
  LOOKBOOK_OG_FALLBACK_TITLE,
  RECEIPT_OG_DESCRIPTION,
  REFERRAL_OG_DESCRIPTION,
  REFERRAL_OG_TITLE,
  STUDIO_OG_DESCRIPTION,
  STUDIO_OG_TITLE,
  invitationPreviewMetadata,
  isStudioReturnPath,
  lookbookPreviewMetadata,
  receiptCardHeadline,
  receiptDocumentTitle,
  receiptPreviewMetadata,
  studioPreviewMetadata,
} from '../../src/lib/og-share'
import { isPreviewImagePath } from '../../src/lib/preview-path'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

function serialized(value: unknown) {
  return JSON.stringify(value)
}

vi.mock('../../src/lib/queries', () => ({
  getPublicReceipt: vi.fn(),
  getPublicLookbookSet: vi.fn(),
  getPublicShareSet: vi.fn(),
}))

vi.mock('../../src/lib/payload', () => ({
  getPayloadClient: vi.fn(async () => ({})),
}))

vi.mock('../../src/lib/referrals', () => ({
  findReferrerByCode: vi.fn(),
}))

describe('link preview copy', () => {
  it('builds receipt titles with a fallback when the set has no title', () => {
    expect(receiptCardHeadline('Peach Glass Almonds')).toBe('Your Peach Glass Almonds set')
    expect(receiptCardHeadline('')).toBe('Your new set')
    expect(receiptCardHeadline('Your set')).toBe('Your new set')
    expect(receiptDocumentTitle('Peach Glass Almonds')).toBe('Your Peach Glass Almonds set | Leisel Rose')
    expect(receiptDocumentTitle(null)).toBe('Your new set | Leisel Rose')
  })

  it('treats studio return paths as studio previews', () => {
    expect(isStudioReturnPath('/studio')).toBe(true)
    expect(isStudioReturnPath('/studio/clients')).toBe(true)
    expect(isStudioReturnPath('/login')).toBe(false)
    expect(isPreviewImagePath('/studio/opengraph-image')).toBe(true)
    expect(isPreviewImagePath('/studio/opengraph-image-yavur0')).toBe(true)
    expect(isPreviewImagePath('/receipt/abc/twitter-image')).toBe(true)
    expect(isPreviewImagePath('/receipt/abc/twitter-image-1diuhs')).toBe(true)
    expect(isPreviewImagePath('/studio/clients')).toBe(false)
  })
})

describe('receipt link previews', () => {
  it('sets noindex metadata and a per-receipt image without private fields', async () => {
    const { getPublicReceipt } = await import('../../src/lib/queries')
    vi.mocked(getPublicReceipt).mockResolvedValue({
      shareToken: 'receipt-token-value-16',
      title: 'Peach Glass Almonds',
      shape: 'Almond',
      length: 'Medium',
      technique: 'gel',
      colorTags: [],
      vibeTags: [],
      completedAt: '2026-12-01',
      priceCents: 6500,
      aftercareTip: 'Oil daily',
      photo: null,
    })

    const { generateMetadata } = await import('../../src/app/(frontend)/receipt/[shareToken]/page')
    const metadata = await generateMetadata({
      params: Promise.resolve({ shareToken: 'receipt-token-value-16' }),
    })

    expect(metadata.title).toEqual({ absolute: 'Your Peach Glass Almonds set | Leisel Rose' })
    expect(metadata.description).toBe(RECEIPT_OG_DESCRIPTION)
    expect(metadata.robots).toEqual({ index: false, follow: false })
    expect(metadata.openGraph).toMatchObject({
      title: 'Your Peach Glass Almonds set | Leisel Rose',
      description: RECEIPT_OG_DESCRIPTION,
    })
    expect(metadata.twitter).toMatchObject({
      card: 'summary_large_image',
    })
    expect(serialized(metadata)).not.toMatch(/6500|Venmo|phone|Avery/i)
    expect(read('src/app/(frontend)/receipt/[shareToken]/page.tsx')).toContain('generateMetadata')
    expect(read('src/app/(frontend)/receipt/[shareToken]/page.tsx')).not.toContain('export const metadata')
    expect(read('src/app/(frontend)/receipt/[shareToken]/opengraph-image.tsx')).toContain('renderOgCard')
  })

  it('falls back to Your new set when the token is missing or untitled', async () => {
    const { getPublicReceipt } = await import('../../src/lib/queries')
    vi.mocked(getPublicReceipt).mockResolvedValue(null)
    const { generateMetadata } = await import('../../src/app/(frontend)/receipt/[shareToken]/page')
    const metadata = await generateMetadata({
      params: Promise.resolve({ shareToken: 'missing-receipt-token' }),
    })
    expect(metadata.title).toEqual({ absolute: 'Your new set | Leisel Rose' })
    expect(receiptPreviewMetadata('missing-receipt-token').robots).toEqual({ index: false, follow: false })
  })
})

describe('invitation link previews', () => {
  it('uses invitation Open Graph copy on login and invite routes', async () => {
    const { generateMetadata } = await import('../../src/app/(frontend)/login/page')
    const metadata = await generateMetadata({ searchParams: Promise.resolve({}) })
    expect(metadata.openGraph).toMatchObject({
      title: INVITATION_OG_TITLE,
      description: INVITATION_OG_DESCRIPTION,
    })
    expect(metadata.twitter).toMatchObject({
      card: 'summary_large_image',
      title: INVITATION_OG_TITLE,
    })
    expect(read('src/app/(frontend)/login/opengraph-image.tsx')).toContain('renderInvitationOgImage')
    expect(read('src/app/(frontend)/invite/[token]/opengraph-image.tsx')).toContain('renderInvitationOgImage')
    expect(metadata.robots).toEqual({ index: false, follow: false })
    expect(serialized(metadata)).not.toMatch(/Sarah|\+1555|phone number/i)

    const invite = await import('../../src/app/(frontend)/invite/[token]/page')
    expect(invite.metadata).toMatchObject(invitationPreviewMetadata('/login'))
    expect(read('src/lib/invite-status.ts')).toContain("appUrl('/login')")
    expect(read('src/lib/client-invites.ts')).toContain('welcomeLoginUrl()')
  })
})

describe('friend referral link previews', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('keeps the public first name out of the title and never adds a phone number', async () => {
    const { findReferrerByCode } = await import('../../src/lib/referrals')
    vi.mocked(findReferrerByCode).mockResolvedValue({
      id: 4,
      firstName: 'Avery',
      phone: '+15555550123',
    } as never)

    const { generateMetadata } = await import('../../src/app/(frontend)/refer/[code]/page')
    const metadata = await generateMetadata({ params: Promise.resolve({ code: 'ab23cd34' }) })
    expect(metadata.title).toEqual({ absolute: REFERRAL_OG_TITLE })
    expect(metadata.description).toBe(REFERRAL_OG_DESCRIPTION)
    expect(metadata.robots).toEqual({ index: false, follow: false })
    expect(metadata.openGraph).toMatchObject({
      title: REFERRAL_OG_TITLE,
    })
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image' })
    expect(serialized(metadata)).not.toContain('+15555550123')
    expect(serialized(metadata)).not.toContain('Avery')
    expect(read('src/app/(frontend)/refer/[code]/opengraph-image.tsx')).toContain("kind: 'referral'")
  })
})

describe('shared set link previews', () => {
  it('points lookbook and sets metadata at per-set preview images', async () => {
    const { getPublicLookbookSet, getPublicShareSet } = await import('../../src/lib/queries')
    const set = {
      id: '12',
      title: 'Peach Glass Almonds',
      shape: 'Almond',
      length: 'Medium',
      technique: 'gel',
      colorTags: [],
      vibeTags: [],
      tags: [],
      completedAt: '2026-12-01',
      leiselsPick: false,
      photos: [],
    }
    vi.mocked(getPublicLookbookSet).mockResolvedValue(set)
    vi.mocked(getPublicShareSet).mockResolvedValue({ ...set, sharePath: '/sets/12' })

    const lookbook = await import('../../src/app/(frontend)/lookbook/[id]/page')
    const lookbookMeta = await lookbook.generateMetadata({ params: Promise.resolve({ id: '12' }) })
    expect(lookbookMeta.openGraph).toMatchObject({
      title: 'Peach Glass Almonds · Leisel Rose',
    })
    expect(lookbookMeta.twitter).toMatchObject({
      card: 'summary_large_image',
    })

    const share = await import('../../src/app/(frontend)/sets/[id]/page')
    const shareMeta = await share.generateMetadata({
      params: Promise.resolve({ id: '12' }),
      searchParams: Promise.resolve({}),
    })
    expect(shareMeta.twitter).toMatchObject({ card: 'summary_large_image' })
    const privateShareMeta = await share.generateMetadata({
      params: Promise.resolve({ id: '12' }),
      searchParams: Promise.resolve({ share: 'private-share-token' }),
    })
    expect(privateShareMeta.openGraph).toMatchObject({
      images: [{ url: '/og/sets/12?share=private-share-token' }],
    })
    expect(lookbookPreviewMetadata({
      title: 'Peach Glass Almonds',
      description: 'Almond',
      url: '/sets/12',
    }).twitter).toMatchObject({ card: 'summary_large_image' })
    expect(LOOKBOOK_OG_FALLBACK_TITLE).toContain('Leisel Rose')
    expect(read('src/lib/share.ts')).toContain('/sets/${id}')
    expect(read('src/app/(frontend)/sets/[id]/opengraph-image.tsx')).toContain("kind: 'lookbook'")
    expect(read('src/app/(frontend)/lookbook/[id]/opengraph-image.tsx')).toContain("kind: 'lookbook'")
  })
})

describe('studio link previews', () => {
  it('uses a generic studio card and keeps studio routes noindex', async () => {
    const studio = await import('../../src/app/(frontend)/studio/layout')
    expect(studio.metadata).toMatchObject(studioPreviewMetadata())
    expect(studio.metadata.robots).toEqual({ index: false, follow: false })
    expect(studio.metadata.title).toEqual({ absolute: STUDIO_OG_TITLE })
    expect(studio.metadata.description).toBe(STUDIO_OG_DESCRIPTION)
    expect(serialized(studio.metadata)).not.toMatch(/Avery|Riley|\+1555|Venmo|priceCents/i)

    const { generateMetadata } = await import('../../src/app/(frontend)/login/page')
    const metadata = await generateMetadata({
      searchParams: Promise.resolve({ next: '/studio/clients' }),
    })
    expect(metadata.openGraph).toMatchObject({
      title: STUDIO_OG_TITLE,
      images: [{ url: '/og/studio' }],
    })
    expect(read('src/lib/sms-templates.ts')).toContain("appUrl('/studio/clients')")
    expect(read('src/proxy.ts')).toContain('isPreviewImagePath')
    expect(read('src/app/(frontend)/studio/opengraph-image.tsx')).toContain('renderStudioOgImage')
    expect(read('src/app/(frontend)/og/studio/route.tsx')).toContain('renderStudioOgImage')
  })
})

describe('home preview stays on the brand card', () => {
  it('keeps the default home Open Graph renderer', () => {
    expect(read('src/app/(frontend)/opengraph-image.tsx')).toContain('renderBrandOgImage')
    expect(read('src/app/(frontend)/twitter-image.tsx')).toContain('renderBrandOgImage')
    expect(read('src/app/(frontend)/layout.tsx')).toContain('metadataBase: metadataBaseUrl()')
  })
})

describe('OG card line icons', () => {
  it('draws a distinct inline SVG icon for each card kind', () => {
    const card = read('src/lib/og-card.tsx')
    expect(card).toContain('function KindIcon')
    expect(card).toContain("kind === 'invitation'")
    expect(card).toContain("kind === 'receipt'")
    expect(card).toContain("kind === 'referral'")
    expect(card).toContain("kind === 'lookbook'")
    expect(card).toContain("kind === 'studio'")
    expect(card).toContain('strokeWidth: 1.75')
    expect(card).toContain('OG_PEACH')
    expect(read('src/lib/og-assets.ts')).toContain('public/brand/leisel-rose-wordmark.png')
  })
})
