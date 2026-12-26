export const DETAIL_STRIP_STALE_MS = 3 * 60 * 1000
export const DETAIL_STRIP_TILE_MIN = 1
export const DETAIL_STRIP_TILE_MAX = 5
export const DETAIL_STRIP_TILE_CROP_MIN = 0.04
export const DETAIL_STRIP_TILE_CROP_MAX = 1.2
export const DETAIL_STRIP_TILE_ZOOM_MIN = 0.55
export const DETAIL_STRIP_TILE_ZOOM_MAX = 2.4
export const DETAIL_STRIP_TILE_NUDGE = 0.018
export const DETAIL_STRIP_TILE_ZOOM_STEP = 0.12
export const DETAIL_STRIP_TILE_ROTATE_STEP = 15
export const DETAIL_STRIP_DEFAULT_CROP = 0.28

export type DetailStripTile = {
  photoIndex: number
  photoId: number | null
  cx: number
  cy: number
  cropSize: number
  zoom: number
  rotation: number
}

export type DetailStripPhotoRef = {
  id: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value)
  return null
}

export function normalizeRotationDegrees(value: number): number {
  if (!Number.isFinite(value)) return 0
  let next = value % 360
  if (next > 180) next -= 360
  if (next <= -180) next += 360
  return next
}

export function clampDetailStripTile(tile: DetailStripTile): DetailStripTile {
  return {
    photoIndex: Math.max(0, Math.round(tile.photoIndex)),
    photoId: tile.photoId != null && Number.isFinite(tile.photoId) && tile.photoId > 0 ? Math.round(tile.photoId) : null,
    cx: clamp(tile.cx, 0, 1),
    cy: clamp(tile.cy, 0, 1),
    cropSize: clamp(tile.cropSize, DETAIL_STRIP_TILE_CROP_MIN, DETAIL_STRIP_TILE_CROP_MAX),
    zoom: clamp(tile.zoom, DETAIL_STRIP_TILE_ZOOM_MIN, DETAIL_STRIP_TILE_ZOOM_MAX),
    rotation: normalizeRotationDegrees(tile.rotation),
  }
}

export function parseDetailStripTile(value: unknown): DetailStripTile | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const photoIndex = asFiniteNumber(record.photoIndex)
  const photoIdRaw = record.photoId
  const photoId = photoIdRaw == null || photoIdRaw === '' ? null : asFiniteNumber(photoIdRaw)
  const cx = asFiniteNumber(record.cx)
  const cy = asFiniteNumber(record.cy)
  const cropSize = asFiniteNumber(record.cropSize ?? record.size)
  const zoom = asFiniteNumber(record.zoom) ?? 1
  const rotation = asFiniteNumber(record.rotation) ?? 0
  if (photoIndex == null || cx == null || cy == null || cropSize == null) return null
  if (photoIdRaw != null && photoIdRaw !== '' && (photoId == null || photoId <= 0)) return null
  return clampDetailStripTile({
    photoIndex,
    photoId,
    cx,
    cy,
    cropSize,
    zoom,
    rotation,
  })
}

export function parseDetailStripTiles(value: unknown): DetailStripTile[] | null {
  if (value == null) return null
  if (!Array.isArray(value) || value.length === 0) return null
  const tiles: DetailStripTile[] = []
  for (const item of value) {
    const tile = parseDetailStripTile(item)
    if (!tile) return null
    tiles.push(tile)
  }
  if (tiles.length < DETAIL_STRIP_TILE_MIN || tiles.length > DETAIL_STRIP_TILE_MAX) return null
  return tiles
}

export function defaultDetailStripTiles(photos: DetailStripPhotoRef[]): DetailStripTile[] {
  if (!photos.length) return []
  const tiles: DetailStripTile[] = []
  if (photos.length === 1) {
    const photo = photos[0]
    if (!photo) return []
    const centers = [0.18, 0.34, 0.5, 0.66, 0.82]
    for (const cx of centers) {
      tiles.push(
        clampDetailStripTile({
          photoIndex: 0,
          photoId: photo.id,
          cx,
          cy: 0.5,
          cropSize: DETAIL_STRIP_DEFAULT_CROP,
          zoom: 1,
          rotation: 0,
        }),
      )
    }
    return tiles
  }

  photos.slice(0, DETAIL_STRIP_TILE_MAX).forEach((photo, photoIndex) => {
    tiles.push(
      clampDetailStripTile({
        photoIndex,
        photoId: photo.id,
        cx: 0.5,
        cy: 0.48,
        cropSize: DETAIL_STRIP_DEFAULT_CROP,
        zoom: 1,
        rotation: 0,
      }),
    )
  })

  const first = photos[0]
  while (first && tiles.length < 3) {
    const offset = tiles.length
    tiles.push(
      clampDetailStripTile({
        photoIndex: 0,
        photoId: first.id,
        cx: 0.28 + offset * 0.18,
        cy: 0.5,
        cropSize: DETAIL_STRIP_DEFAULT_CROP,
        zoom: 1,
        rotation: 0,
      }),
    )
  }
  return tiles
}

export function resolveDetailStripTilePhotoIndex(
  tile: DetailStripTile,
  photos: DetailStripPhotoRef[],
): number {
  if (tile.photoId != null) {
    const byId = photos.findIndex((photo) => photo.id === tile.photoId)
    if (byId >= 0) return byId
  }
  if (tile.photoIndex >= 0 && tile.photoIndex < photos.length) return tile.photoIndex
  return 0
}

export function detailStripRunStartedAtMs(input: {
  detailStripStartedAt?: string | Date | null
  updatedAt?: string | Date | null
}): number | null {
  const raw = input.detailStripStartedAt || input.updatedAt
  if (!raw) return null
  const time = raw instanceof Date ? raw.getTime() : new Date(raw).getTime()
  return Number.isFinite(time) ? time : null
}

export function isDetailStripGeneratingStale(
  status: string | null | undefined,
  startedAt?: string | Date | null,
  updatedAt?: string | Date | null,
  now = Date.now(),
): boolean {
  if (status !== 'generating') return false
  const started = detailStripRunStartedAtMs({ detailStripStartedAt: startedAt, updatedAt })
  if (started == null) return true
  return now - started > DETAIL_STRIP_STALE_MS
}

export function detailStripFailureStatus(hasExistingStrip: boolean): 'ready' | 'failed' {
  return hasExistingStrip ? 'ready' : 'failed'
}

export function nudgeDetailStripTile(
  tile: DetailStripTile,
  direction: 'left' | 'right' | 'up' | 'down',
): DetailStripTile {
  const next = { ...tile }
  if (direction === 'left') next.cx -= DETAIL_STRIP_TILE_NUDGE
  if (direction === 'right') next.cx += DETAIL_STRIP_TILE_NUDGE
  if (direction === 'up') next.cy -= DETAIL_STRIP_TILE_NUDGE
  if (direction === 'down') next.cy += DETAIL_STRIP_TILE_NUDGE
  return clampDetailStripTile(next)
}

export function zoomDetailStripTile(tile: DetailStripTile, direction: 'in' | 'out'): DetailStripTile {
  const delta = direction === 'in' ? DETAIL_STRIP_TILE_ZOOM_STEP : -DETAIL_STRIP_TILE_ZOOM_STEP
  return clampDetailStripTile({ ...tile, zoom: tile.zoom + delta })
}

export function rotateDetailStripTile(tile: DetailStripTile, delta: number): DetailStripTile {
  return clampDetailStripTile({ ...tile, rotation: tile.rotation + delta })
}

export function detailStripTileCropPixels(
  tile: DetailStripTile,
  imageWidth: number,
  imageHeight: number,
  canvasWidth: number,
  canvasHeight: number,
): { cropW: number; cropH: number } {
  const spec = clampDetailStripTile(tile)
  const minSide = Math.min(imageWidth, imageHeight)
  const cropH = Math.max(16, (spec.cropSize / Math.max(0.4, spec.zoom)) * minSide)
  const cropW = cropH * (canvasWidth / Math.max(1, canvasHeight))
  return { cropW, cropH }
}

export type DetailStripPreviewDrawTransform = {
  cx: number
  cy: number
  cropW: number
  cropH: number
  rotationRad: number
  scaleX: number
  scaleY: number
}

export function detailStripPreviewDrawTransform(
  tile: DetailStripTile,
  imageWidth: number,
  imageHeight: number,
  canvasWidth: number,
  canvasHeight: number,
): DetailStripPreviewDrawTransform {
  const spec = clampDetailStripTile(tile)
  const { cropW, cropH } = detailStripTileCropPixels(
    spec,
    imageWidth,
    imageHeight,
    canvasWidth,
    canvasHeight,
  )
  return {
    cx: spec.cx * imageWidth,
    cy: spec.cy * imageHeight,
    cropW,
    cropH,
    rotationRad: (spec.rotation * Math.PI) / 180,
    scaleX: canvasWidth / Math.max(cropW, 1e-6),
    scaleY: canvasHeight / Math.max(cropH, 1e-6),
  }
}

export function detailStripPreviewSourcePoint(
  transform: DetailStripPreviewDrawTransform,
  canvasX: number,
  canvasY: number,
  canvasWidth: number,
  canvasHeight: number,
): { x: number; y: number } {
  const dx = canvasX - canvasWidth / 2
  const dy = canvasY - canvasHeight / 2
  const cos = Math.cos(transform.rotationRad)
  const sin = Math.sin(transform.rotationRad)
  const unrotatedX = dx * cos + dy * sin
  const unrotatedY = -dx * sin + dy * cos
  return {
    x: transform.cx + unrotatedX / transform.scaleX,
    y: transform.cy + unrotatedY / transform.scaleY,
  }
}

export function detailStripPreviewSourceWindow(
  transform: DetailStripPreviewDrawTransform,
): { left: number; top: number; right: number; bottom: number; reach: number } {
  const reach = Math.hypot(transform.cropW, transform.cropH) / 2
  return {
    left: transform.cx - reach,
    top: transform.cy - reach,
    right: transform.cx + reach,
    bottom: transform.cy + reach,
    reach,
  }
}

export function panDetailStripTile(
  tile: DetailStripTile,
  screenDelta: { dx: number; dy: number },
  view: {
    canvasWidth: number
    canvasHeight: number
    imageWidth: number
    imageHeight: number
  },
): DetailStripTile {
  if (
    !(view.canvasWidth > 0) ||
    !(view.canvasHeight > 0) ||
    !(view.imageWidth > 1) ||
    !(view.imageHeight > 1)
  ) {
    return clampDetailStripTile(tile)
  }

  const spec = clampDetailStripTile(tile)
  const { cropW, cropH } = detailStripTileCropPixels(
    spec,
    view.imageWidth,
    view.imageHeight,
    view.canvasWidth,
    view.canvasHeight,
  )
  const rad = (-spec.rotation * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const localDx = screenDelta.dx * cos - screenDelta.dy * sin
  const localDy = screenDelta.dx * sin + screenDelta.dy * cos
  const imageDx = localDx * (cropW / view.canvasWidth)
  const imageDy = localDy * (cropH / view.canvasHeight)
  return clampDetailStripTile({
    ...spec,
    cx: spec.cx - imageDx / view.imageWidth,
    cy: spec.cy - imageDy / view.imageHeight,
  })
}
