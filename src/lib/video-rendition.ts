import type { MediaLike } from './media'

export const RENDITION_MAX_LONG_EDGE = 1080
export const RENDITION_CRF = 20
export const RENDITION_MAX_FPS = 60
const RENDITION_MIN_SAVINGS = 0.3
export const MEDIA_RENDITION_CONTEXT_KEY = 'skipMediaRendition'

export type VideoRenditionLike = MediaLike & {
  filesize?: number | null
  renditionUrl?: string | null
  renditionFilename?: string | null
  renditionFilesize?: number | null
  renditionWidth?: number | null
  renditionHeight?: number | null
  renditionSkipped?: boolean | null
}

export function renditionFilenameForVideo(filename?: string | null, id?: number | string | null): string {
  const base = String(filename || `clip-${id || 'video'}`)
    .replace(/\.[^.]+$/, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${base || 'clip'}-rendition.mp4`
}

export function isRenditionFilename(filename?: string | null): boolean {
  const value = String(filename || '')
    .split('?')[0]
    ?.split('#')[0]
    ?.split('/')
    .pop()
  return Boolean(value && /-rendition(?:-\d+)?\.mp4$/i.test(value))
}

export function videoRenditionUrl(media?: VideoRenditionLike | null): string | null {
  if (!media) return null
  if (media.renditionUrl) return media.renditionUrl
  if (media.renditionFilename) return `/api/media/file/${media.renditionFilename}`
  return null
}

export function videoOriginalPlaybackUrl(media?: VideoRenditionLike | null): string | null {
  return media?.url || null
}

export function videoInlinePlaybackUrl(media?: VideoRenditionLike | null): string | null {
  return videoRenditionUrl(media) || videoOriginalPlaybackUrl(media)
}

export function renditionIsWorthKeeping(originalBytes: number, renditionBytes: number): boolean {
  if (!Number.isFinite(originalBytes) || !Number.isFinite(renditionBytes)) return false
  if (originalBytes <= 0 || renditionBytes <= 0) return false
  return renditionBytes <= originalBytes * (1 - RENDITION_MIN_SAVINGS)
}
