export const STRIP_BACKGROUND = '#0B0A0C'
export const STRIP_DIVIDER = '#F4B2A1'
export const STRIP_TILE_COUNT = 5

export const FINGER_LANDMARKS = [
  { id: 'thumb', label: 'Thumb', dip: 3, tip: 4 },
  { id: 'index', label: 'Index', dip: 7, tip: 8 },
  { id: 'middle', label: 'Middle', dip: 11, tip: 12 },
  { id: 'ring', label: 'Ring', dip: 15, tip: 16 },
  { id: 'pinky', label: 'Pinky', dip: 19, tip: 20 },
] as const

export type FingerId = (typeof FINGER_LANDMARKS)[number]['id']

export type Point = {
  x: number
  y: number
}

export type Landmark = Point & {
  z?: number
  visibility?: number
  presence?: number
}

export type NailNudge = {
  dx: number
  dy: number
  zoom: number
}

export type NailTile = {
  finger: FingerId
  label: string
  dip: Point
  tip: Point
  center: Point
  cropSize: number
  angle: number
  rotation: number
  skipped: boolean
  nudge: NailNudge
}

export type StripLayout = {
  width: number
  height: number
  padding: number
  gap: number
  tileWidth: number
  tileHeight: number
  radius: number
  tileRadius: number
  tiles: Array<{ x: number; y: number; width: number; height: number }>
}

export type PixelBuffer = {
  width: number
  height: number
  data: Uint8ClampedArray | Uint8Array
}

export const DEFAULT_NUDGE: NailNudge = { dx: 0, dy: 0, zoom: 1 }

export const STRIP_LAYOUT_DEFAULTS = {
  tileWidth: 220,
  tileHeight: 280,
  padding: 16,
  gap: 10,
  radius: 22,
  tileRadius: 14,
} as const

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

export function nailAxisAngle(dip: Point, tip: Point): number {
  return Math.atan2(tip.y - dip.y, tip.x - dip.x)
}

export function uprightRotation(angle: number): number {
  return -angle - Math.PI / 2
}

export function nailCropSize(dip: Point, tip: Point, imageMinSide: number): number {
  const nailLength = Math.max(distance(dip, tip), imageMinSide * 0.035)
  return clamp(nailLength * 1.9, imageMinSide * 0.07, imageMinSide * 0.28)
}

export function geometricNailCenter(dip: Point, tip: Point): Point {
  return {
    x: dip.x * 0.22 + tip.x * 0.78,
    y: dip.y * 0.22 + tip.y * 0.78,
  }
}

export function isLikelySkin(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  if (r < 60 || g < 30 || b < 15) return false
  if (max - min < 12) return false
  if (r <= g || r <= b) return false
  if (Math.abs(r - g) < 12) return false
  const saturation = max === 0 ? 0 : (max - min) / max
  if (saturation > 0.62) return false
  if (g < r * 0.45) return false
  const hue = rgbHue(r, g, b)
  return hue >= 5 && hue <= 50
}

function rgbHue(r: number, g: number, b: number): number {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const delta = max - min
  if (delta === 0) return 0
  let hue = 0
  if (max === rn) hue = ((gn - bn) / delta) % 6
  else if (max === gn) hue = (bn - rn) / delta + 2
  else hue = (rn - gn) / delta + 4
  hue *= 60
  return hue < 0 ? hue + 360 : hue
}

function pixelAt(buffer: PixelBuffer, x: number, y: number): [number, number, number] | null {
  const px = Math.round(x)
  const py = Math.round(y)
  if (px < 0 || py < 0 || px >= buffer.width || py >= buffer.height) return null
  const index = (py * buffer.width + px) * 4
  return [buffer.data[index] || 0, buffer.data[index + 1] || 0, buffer.data[index + 2] || 0]
}

export function snapNailCenter(
  buffer: PixelBuffer,
  dip: Point,
  tip: Point,
  cropSize: number,
): Point {
  const fallback = geometricNailCenter(dip, tip)
  const radius = Math.max(6, cropSize * 0.42)
  const minX = Math.max(0, Math.floor(fallback.x - radius))
  const maxX = Math.min(buffer.width - 1, Math.ceil(fallback.x + radius))
  const minY = Math.max(0, Math.floor(fallback.y - radius))
  const maxY = Math.min(buffer.height - 1, Math.ceil(fallback.y + radius))

  let skinCount = 0
  let skinR = 0
  let skinG = 0
  let skinB = 0
  for (let y = minY; y <= maxY; y += 2) {
    for (let x = minX; x <= maxX; x += 2) {
      const pixel = pixelAt(buffer, x, y)
      if (!pixel) continue
      if (!isLikelySkin(pixel[0], pixel[1], pixel[2])) continue
      skinCount += 1
      skinR += pixel[0]
      skinG += pixel[1]
      skinB += pixel[2]
    }
  }

  const avgSkin =
    skinCount > 8
      ? { r: skinR / skinCount, g: skinG / skinCount, b: skinB / skinCount }
      : null

  let weight = 0
  let sumX = 0
  let sumY = 0
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const pixel = pixelAt(buffer, x, y)
      if (!pixel) continue
      const [r, g, b] = pixel
      const skin = isLikelySkin(r, g, b)
      const distFromSkin = avgSkin
        ? Math.hypot(r - avgSkin.r, g - avgSkin.g, b - avgSkin.b)
        : 0
      const nailLike = !skin || distFromSkin > 38
      if (!nailLike) continue
      const dx = x - fallback.x
      const dy = y - fallback.y
      if (dx * dx + dy * dy > radius * radius) continue
      const score = skin ? distFromSkin : 48 + distFromSkin
      weight += score
      sumX += x * score
      sumY += y * score
    }
  }

  if (weight < 80) return fallback

  const snapped = { x: sumX / weight, y: sumY / weight }
  const shift = distance(fallback, snapped)
  const maxShift = cropSize * 0.28
  if (shift <= maxShift) return snapped
  const scale = maxShift / shift
  return {
    x: fallback.x + (snapped.x - fallback.x) * scale,
    y: fallback.y + (snapped.y - fallback.y) * scale,
  }
}

export function applyNudge(center: Point, cropSize: number, nudge: NailNudge): { center: Point; cropSize: number } {
  const zoom = clamp(nudge.zoom || 1, 0.7, 1.45)
  return {
    center: {
      x: center.x + nudge.dx,
      y: center.y + nudge.dy,
    },
    cropSize: cropSize / zoom,
  }
}

export function landmarkVisible(point: Landmark | undefined, width: number, height: number): boolean {
  if (!point) return false
  const x = point.x * width
  const y = point.y * height
  if (x < -width * 0.04 || y < -height * 0.04 || x > width * 1.04 || y > height * 1.04) return false
  // MediaPipe Tasks Vision 1.5 reports visibility 0 even for detected fingertips.
  if (typeof point.visibility === 'number' && point.visibility > 0 && point.visibility < 0.35) return false
  if (typeof point.presence === 'number' && point.presence > 0 && point.presence < 0.35) return false
  return true
}

export function scoreHand(landmarks: Landmark[], width: number, height: number): number {
  let score = 0
  for (const finger of FINGER_LANDMARKS) {
    const dip = landmarks[finger.dip]
    const tip = landmarks[finger.tip]
    if (!landmarkVisible(dip, width, height) || !landmarkVisible(tip, width, height)) continue
    const dipPx = { x: dip.x * width, y: dip.y * height }
    const tipPx = { x: tip.x * width, y: tip.y * height }
    score += 1 + Math.min(1, distance(dipPx, tipPx) / (Math.min(width, height) * 0.08))
  }
  return score
}

export function pickBestHandIndex(
  hands: Landmark[][],
  width: number,
  height: number,
): number {
  let best = -1
  let bestScore = 0
  hands.forEach((hand, index) => {
    const score = scoreHand(hand, width, height)
    if (score > bestScore) {
      bestScore = score
      best = index
    }
  })
  return bestScore >= 2.2 ? best : -1
}

export function tilesFromHand(
  landmarks: Landmark[],
  width: number,
  height: number,
  buffer?: PixelBuffer | null,
): NailTile[] {
  const imageMinSide = Math.min(width, height)
  const tiles: NailTile[] = []
  for (const finger of FINGER_LANDMARKS) {
    const dipLm = landmarks[finger.dip]
    const tipLm = landmarks[finger.tip]
    if (!landmarkVisible(dipLm, width, height) || !landmarkVisible(tipLm, width, height)) continue
    const dip = { x: dipLm.x * width, y: dipLm.y * height }
    const tip = { x: tipLm.x * width, y: tipLm.y * height }
    const cropSize = nailCropSize(dip, tip, imageMinSide)
    const geometric = geometricNailCenter(dip, tip)
    const center = buffer ? snapNailCenter(buffer, dip, tip, cropSize) : geometric
    const angle = nailAxisAngle(dip, tip)
    tiles.push({
      finger: finger.id,
      label: finger.label,
      dip,
      tip,
      center,
      cropSize,
      angle,
      rotation: uprightRotation(angle),
      skipped: false,
      nudge: { ...DEFAULT_NUDGE },
    })
  }
  return tiles
}

export function cleanDetection(tiles: NailTile[]): boolean {
  return tiles.filter((tile) => !tile.skipped).length >= 3
}

export function includedTiles(tiles: NailTile[]): NailTile[] {
  return tiles.filter((tile) => !tile.skipped)
}

export function stripLayout(tileCount = STRIP_TILE_COUNT, overrides: Partial<typeof STRIP_LAYOUT_DEFAULTS> = {}): StripLayout {
  const count = Math.max(1, tileCount)
  const tileWidth = overrides.tileWidth ?? STRIP_LAYOUT_DEFAULTS.tileWidth
  const tileHeight = overrides.tileHeight ?? STRIP_LAYOUT_DEFAULTS.tileHeight
  const padding = overrides.padding ?? STRIP_LAYOUT_DEFAULTS.padding
  const gap = overrides.gap ?? STRIP_LAYOUT_DEFAULTS.gap
  const radius = overrides.radius ?? STRIP_LAYOUT_DEFAULTS.radius
  const tileRadius = overrides.tileRadius ?? STRIP_LAYOUT_DEFAULTS.tileRadius
  const width = padding * 2 + count * tileWidth + (count - 1) * gap
  const height = padding * 2 + tileHeight
  const tiles = Array.from({ length: count }, (_, index) => ({
    x: padding + index * (tileWidth + gap),
    y: padding,
    width: tileWidth,
    height: tileHeight,
  }))
  return { width, height, padding, gap, tileWidth, tileHeight, radius, tileRadius, tiles }
}

export function nudgeStep(cropSize: number): number {
  return Math.max(4, cropSize * 0.06)
}

export function nextNudge(nudge: NailNudge, direction: 'left' | 'right' | 'up' | 'down' | 'in' | 'out', cropSize: number): NailNudge {
  const step = nudgeStep(cropSize)
  if (direction === 'left') return { ...nudge, dx: nudge.dx - step }
  if (direction === 'right') return { ...nudge, dx: nudge.dx + step }
  if (direction === 'up') return { ...nudge, dy: nudge.dy - step }
  if (direction === 'down') return { ...nudge, dy: nudge.dy + step }
  if (direction === 'in') return { ...nudge, zoom: clamp(nudge.zoom + 0.08, 0.7, 1.45) }
  return { ...nudge, zoom: clamp(nudge.zoom - 0.08, 0.7, 1.45) }
}
