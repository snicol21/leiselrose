export const DEFAULT_FOCAL_X = 50
export const DEFAULT_FOCAL_Y = 50
export const DEFAULT_FOCAL_ZOOM = 1
export const MIN_FOCAL_ZOOM = 1
export const MAX_FOCAL_ZOOM = 1.8

export type PhotoFraming = {
  focalX: number
  focalY: number
  focalZoom: number
}

export type PhotoFramingLike = {
  focalX?: number | null
  focalY?: number | null
  focalZoom?: number | null
}

export function clampFocal(value: unknown, fallback = DEFAULT_FOCAL_X): number {
  const amount = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(amount)) return fallback
  return Math.min(100, Math.max(0, amount))
}

export function clampFocalZoom(value: unknown, fallback = DEFAULT_FOCAL_ZOOM): number {
  const amount = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(amount)) return fallback
  return Math.min(MAX_FOCAL_ZOOM, Math.max(MIN_FOCAL_ZOOM, amount))
}

export function normalizePhotoFraming(value?: PhotoFramingLike | null): PhotoFraming {
  return {
    focalX: clampFocal(value?.focalX, DEFAULT_FOCAL_X),
    focalY: clampFocal(value?.focalY, DEFAULT_FOCAL_Y),
    focalZoom: clampFocalZoom(value?.focalZoom, DEFAULT_FOCAL_ZOOM),
  }
}

export function parsePhotoFraming(body: Record<string, unknown>): { data?: PhotoFraming; error?: string } {
  if (body.focalX === undefined && body.focalY === undefined && body.focalZoom === undefined) {
    return { error: 'Send the photo framing to save.' }
  }
  const focalX = body.focalX === undefined || body.focalX === null ? DEFAULT_FOCAL_X : Number(body.focalX)
  const focalY = body.focalY === undefined || body.focalY === null ? DEFAULT_FOCAL_Y : Number(body.focalY)
  const focalZoom = body.focalZoom === undefined || body.focalZoom === null ? DEFAULT_FOCAL_ZOOM : Number(body.focalZoom)
  if (!Number.isFinite(focalX) || !Number.isFinite(focalY) || !Number.isFinite(focalZoom)) {
    return { error: 'Choose a valid photo framing.' }
  }
  if (focalX < 0 || focalX > 100 || focalY < 0 || focalY > 100) {
    return { error: 'Keep the photo focus between 0 and 100.' }
  }
  if (focalZoom < MIN_FOCAL_ZOOM || focalZoom > MAX_FOCAL_ZOOM) {
    return { error: 'Keep zoom between 1.0x and 1.8x.' }
  }
  return {
    data: {
      focalX: Math.round(focalX * 10) / 10,
      focalY: Math.round(focalY * 10) / 10,
      focalZoom: Math.round(focalZoom * 100) / 100,
    },
  }
}

export function photoFramingStyle(value?: PhotoFramingLike | null): {
  objectFit: 'cover'
  objectPosition: string
  transform?: string
  transformOrigin?: string
} {
  const framing = normalizePhotoFraming(value)
  const style: {
    objectFit: 'cover'
    objectPosition: string
    transform?: string
    transformOrigin?: string
  } = {
    objectFit: 'cover',
    objectPosition: `${framing.focalX}% ${framing.focalY}%`,
  }
  if (framing.focalZoom > 1) {
    style.transform = `scale(${framing.focalZoom})`
    style.transformOrigin = `${framing.focalX}% ${framing.focalY}%`
  }
  return style
}

export function framingIsDefault(value?: PhotoFramingLike | null): boolean {
  const framing = normalizePhotoFraming(value)
  return framing.focalX === DEFAULT_FOCAL_X && framing.focalY === DEFAULT_FOCAL_Y && framing.focalZoom === DEFAULT_FOCAL_ZOOM
}
