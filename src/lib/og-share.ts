import type { Metadata } from 'next'
import { isVideoMedia, mediaDisplayUrl, type MediaLike } from './media'
import type { PublicPhoto } from './privacy'
import { SITE_NAME } from './site'

export const RECEIPT_OG_DESCRIPTION = 'Your photos and receipt from Leisel Rose.'
export const INVITATION_OG_TITLE = "You're invited to Leisel Rose"
export const INVITATION_OG_DESCRIPTION = 'Tap to set up your nail page.'
export const REFERRAL_OG_TITLE = "A friend thinks you'll love Leisel Rose"
export const REFERRAL_OG_DESCRIPTION = "Request a spot on Leisel's private nail client list."
export const STUDIO_OG_TITLE = 'Studio | Leisel Rose'
export const STUDIO_OG_DESCRIPTION = 'Sign in to open the Leisel Rose studio.'
export const LOOKBOOK_OG_FALLBACK_TITLE = 'Finished sets from the Leisel Rose lookbook'

const PRIVATE_ROBOTS = { index: false, follow: false } as const

export function receiptCardHeadline(title?: string | null): string {
  const trimmed = String(title || '').trim()
  if (!trimmed || trimmed === 'Your set') return 'Your new set'
  return `Your ${trimmed} set`
}

export function receiptDocumentTitle(title?: string | null): string {
  return `${receiptCardHeadline(title)} | ${SITE_NAME}`
}

export function isStudioReturnPath(path?: string | null): boolean {
  const value = String(path || '').trim()
  return value === '/studio' || value.startsWith('/studio/')
}

export function ogStillPhotoUrl(photo?: MediaLike | PublicPhoto | null): string | null {
  if (!photo) return null
  if (isVideoMedia(photo)) {
    return mediaDisplayUrl(photo, 'card') || photo.cardUrl || photo.thumbUrl || null
  }
  return mediaDisplayUrl(photo, 'card') || photo.url || null
}

function previewMetadata(opts: {
  title: string
  description: string
  url: string
  robots?: Metadata['robots']
  absoluteTitle?: boolean
  imagePath?: string
  imageAlt?: string
}): Metadata {
  const images = opts.imagePath
    ? [{ url: opts.imagePath, width: 1200, height: 630, alt: opts.imageAlt || opts.title }]
    : undefined
  return {
    title: opts.absoluteTitle ? { absolute: opts.title } : opts.title,
    description: opts.description,
    ...(opts.robots ? { robots: opts.robots } : {}),
    openGraph: {
      title: opts.title,
      description: opts.description,
      url: opts.url,
      type: 'website',
      siteName: SITE_NAME,
      ...(images ? { images } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: opts.title,
      description: opts.description,
      ...(opts.imagePath ? { images: [opts.imagePath] } : {}),
    },
  }
}

export function receiptPreviewMetadata(shareToken: string, title?: string | null): Metadata {
  const token = encodeURIComponent(shareToken)
  return previewMetadata({
    title: receiptDocumentTitle(title),
    description: RECEIPT_OG_DESCRIPTION,
    url: `/receipt/${token}`,
    robots: PRIVATE_ROBOTS,
    absoluteTitle: true,
  })
}

export function invitationPreviewMetadata(url = '/login'): Metadata {
  return previewMetadata({
    title: INVITATION_OG_TITLE,
    description: INVITATION_OG_DESCRIPTION,
    url,
    robots: PRIVATE_ROBOTS,
    absoluteTitle: true,
  })
}

export function referralPreviewMetadata(code: string, firstName?: string | null): Metadata {
  void firstName
  const token = encodeURIComponent(code)
  return previewMetadata({
    title: REFERRAL_OG_TITLE,
    description: REFERRAL_OG_DESCRIPTION,
    url: `/refer/${token}`,
    robots: PRIVATE_ROBOTS,
    absoluteTitle: true,
  })
}

export function studioPreviewMetadata(url = '/studio', imagePath?: string): Metadata {
  return previewMetadata({
    title: STUDIO_OG_TITLE,
    description: STUDIO_OG_DESCRIPTION,
    url,
    imagePath,
    imageAlt: 'Leisel Rose studio',
    robots: PRIVATE_ROBOTS,
    absoluteTitle: true,
  })
}

export function lookbookPreviewMetadata(opts: {
  title: string
  description: string
  url: string
  imagePath?: string
}): Metadata {
  return {
    title: opts.title,
    description: `${opts.title} · ${opts.description} · ${SITE_NAME}`,
    openGraph: {
      title: `${opts.title} · ${SITE_NAME}`,
      description: opts.description,
      url: opts.url,
      type: 'website',
      siteName: SITE_NAME,
      ...(opts.imagePath
        ? { images: [{ url: opts.imagePath, width: 1200, height: 630, alt: `${opts.title} by ${SITE_NAME}` }] }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: `${opts.title} · ${SITE_NAME}`,
      description: opts.description,
      ...(opts.imagePath ? { images: [opts.imagePath] } : {}),
    },
  }
}
