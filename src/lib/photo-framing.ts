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

function isUnsetFramingValue(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return true
  return typeof value === 'string' && value.trim() === ''
}

export function clampFocal(value: unknown, fallback = DEFAULT_FOCAL_X): number {
  if (isUnsetFramingValue(value)) return fallback
  const amount = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(amount)) return fallback
  return Math.min(100, Math.max(0, amount))
}

export function clampFocalZoom(value: unknown, fallback = DEFAULT_FOCAL_ZOOM): number {
  if (isUnsetFramingValue(value)) return fallback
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

export type CoverFrameMetrics = {
  frameWidth: number
  frameHeight: number
  imageWidth: number
  imageHeight: number
}

export type FramePoint = {
  x: number
  y: number
}

function coverLayout(metrics: CoverFrameMetrics) {
  const frameWidth = Math.max(0, metrics.frameWidth)
  const frameHeight = Math.max(0, metrics.frameHeight)
  const imageWidth = metrics.imageWidth > 0 ? metrics.imageWidth : frameWidth
  const imageHeight = metrics.imageHeight > 0 ? metrics.imageHeight : frameHeight
  if (!frameWidth || !frameHeight || !imageWidth || !imageHeight) {
    return { frameWidth, frameHeight, coverWidth: frameWidth, coverHeight: frameHeight, overflowX: 0, overflowY: 0 }
  }
  const scale = Math.max(frameWidth / imageWidth, frameHeight / imageHeight)
  const coverWidth = imageWidth * scale
  const coverHeight = imageHeight * scale
  return {
    frameWidth,
    frameHeight,
    coverWidth,
    coverHeight,
    overflowX: Math.max(0, coverWidth - frameWidth),
    overflowY: Math.max(0, coverHeight - frameHeight),
  }
}

function axisFocalFromGrab(
  grab: number,
  pointer: number,
  coverSize: number,
  overflow: number,
  frameSize: number,
  zoom: number,
  fallback: number,
): number {
  if (!frameSize) return fallback
  if (zoom <= 1) {
    if (overflow <= 0.5) return fallback
    return clampFocal(((grab * coverSize - pointer) / overflow) * 100, fallback)
  }
  const denom = frameSize * (1 - zoom) - zoom * overflow
  if (Math.abs(denom) < 0.001) return fallback
  return clampFocal(((pointer - zoom * grab * coverSize) / denom) * 100, fallback)
}

export function imagePointAtFrame(
  point: FramePoint,
  framing: PhotoFramingLike | null | undefined,
  metrics: CoverFrameMetrics,
): FramePoint {
  const layout = coverLayout(metrics)
  const next = normalizePhotoFraming(framing)
  const zoom = next.focalZoom
  const originX = layout.frameWidth * (next.focalX / 100)
  const originY = layout.frameHeight * (next.focalY / 100)
  const unscaledX = zoom > 1 ? originX + (point.x - originX) / zoom : point.x
  const unscaledY = zoom > 1 ? originY + (point.y - originY) / zoom : point.y
  return {
    x: layout.coverWidth ? (unscaledX + layout.overflowX * (next.focalX / 100)) / layout.coverWidth : 0.5,
    y: layout.coverHeight ? (unscaledY + layout.overflowY * (next.focalY / 100)) / layout.coverHeight : 0.5,
  }
}

export function framePointForImage(
  imagePoint: FramePoint,
  framing: PhotoFramingLike | null | undefined,
  metrics: CoverFrameMetrics,
): FramePoint {
  const layout = coverLayout(metrics)
  const next = normalizePhotoFraming(framing)
  const zoom = next.focalZoom
  const unscaledX = imagePoint.x * layout.coverWidth - layout.overflowX * (next.focalX / 100)
  const unscaledY = imagePoint.y * layout.coverHeight - layout.overflowY * (next.focalY / 100)
  if (zoom <= 1) return { x: unscaledX, y: unscaledY }
  const originX = layout.frameWidth * (next.focalX / 100)
  const originY = layout.frameHeight * (next.focalY / 100)
  return {
    x: originX + (unscaledX - originX) * zoom,
    y: originY + (unscaledY - originY) * zoom,
  }
}

export function focalFromPointerDrag({
  startFocalX,
  startFocalY,
  zoom,
  grabU,
  grabV,
  pointerX,
  pointerY,
  metrics,
}: {
  startFocalX: number
  startFocalY: number
  zoom: number
  grabU: number
  grabV: number
  pointerX: number
  pointerY: number
  metrics: CoverFrameMetrics
}): { focalX: number; focalY: number } {
  const layout = coverLayout(metrics)
  const safeZoom = clampFocalZoom(zoom)
  return {
    focalX: axisFocalFromGrab(
      grabU,
      pointerX,
      layout.coverWidth,
      layout.overflowX,
      layout.frameWidth,
      safeZoom,
      startFocalX,
    ),
    focalY: axisFocalFromGrab(
      grabV,
      pointerY,
      layout.coverHeight,
      layout.overflowY,
      layout.frameHeight,
      safeZoom,
      startFocalY,
    ),
  }
}
