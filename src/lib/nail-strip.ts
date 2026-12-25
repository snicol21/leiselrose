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

export type NailPlateRefinement = {
  center: Point
  cropSize: number
  confidence: number
  clearPlate: boolean
}

type Rgb = { r: number; g: number; b: number }

function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function saturationOf(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

function colorDistance(a: Rgb, r: number, g: number, b: number): number {
  return Math.hypot(r - a.r, g - a.g, b - a.b)
}

function averageColor(samples: Rgb[]): Rgb | null {
  if (samples.length < 6) return null
  let r = 0
  let g = 0
  let b = 0
  for (const sample of samples) {
    r += sample.r
    g += sample.g
    b += sample.b
  }
  return { r: r / samples.length, g: g / samples.length, b: b / samples.length }
}

function clampShift(fallback: Point, next: Point, maxShift: number): Point {
  const shift = distance(fallback, next)
  if (shift <= maxShift) return next
  const scale = maxShift / shift
  return {
    x: fallback.x + (next.x - fallback.x) * scale,
    y: fallback.y + (next.y - fallback.y) * scale,
  }
}

function nailAxes(dip: Point, tip: Point): { along: Point; across: Point } {
  const length = Math.max(distance(dip, tip), 1)
  const along = { x: (tip.x - dip.x) / length, y: (tip.y - dip.y) / length }
  return { along, across: { x: -along.y, y: along.x } }
}

function localToImage(origin: Point, across: Point, along: Point, lx: number, ly: number): Point {
  return {
    x: origin.x + across.x * lx + along.x * ly,
    y: origin.y + across.y * lx + along.y * ly,
  }
}

export function refineNailPlate(
  buffer: PixelBuffer,
  dip: Point,
  tip: Point,
  cropSize: number,
  finger?: FingerId,
): NailPlateRefinement {
  const fallback = geometricNailCenter(dip, tip)
  const { along, across } = nailAxes(dip, tip)
  const half = Math.max(10, cropSize * 0.52)
  const step = Math.max(1, cropSize / 88)
  const cols = Math.max(12, Math.round((half * 2) / step))
  const rows = cols
  const maxShift = cropSize * 0.3

  const skinSamples: Rgb[] = []
  const cornerSamples: Rgb[] = []
  const grid: Array<Rgb | null> = Array.from({ length: cols * rows }, () => null)

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const lx = -half + (col + 0.5) * ((half * 2) / cols)
      const ly = -half + (row + 0.5) * ((half * 2) / rows)
      const point = localToImage(fallback, across, along, lx, ly)
      const pixel = pixelAt(buffer, point.x, point.y)
      if (!pixel) continue
      const rgb = { r: pixel[0], g: pixel[1], b: pixel[2] }
      grid[row * cols + col] = rgb

      const proximal = ly < -half * 0.28
      const lateral = Math.abs(lx) > half * 0.34 && ly < half * 0.22
      if ((proximal || lateral) && isLikelySkin(rgb.r, rgb.g, rgb.b)) {
        skinSamples.push(rgb)
      }
      const nearCorner = (col < 2 || col >= cols - 2) && (row < 2 || row >= rows - 2)
      if (nearCorner) cornerSamples.push(rgb)
    }
  }

  const avgSkin = averageColor(skinSamples)
  const avgCorner = averageColor(cornerSamples)
  const scores = new Float32Array(cols * rows)
  let nailCells = 0
  let skinCells = 0

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const rgb = grid[row * cols + col]
      if (!rgb) continue
      const lx = -half + (col + 0.5) * ((half * 2) / cols)
      const ly = -half + (row + 0.5) * ((half * 2) / rows)
      if (Math.abs(lx) > half * 0.78) continue

      const skinLike = isLikelySkin(rgb.r, rgb.g, rgb.b)
      const distSkin = avgSkin ? colorDistance(avgSkin, rgb.r, rgb.g, rgb.b) : skinLike ? 0 : 46
      const distCorner = avgCorner ? colorDistance(avgCorner, rgb.r, rgb.g, rgb.b) : 80
      const lum = luminance(rgb.r, rgb.g, rgb.b)
      const sat = saturationOf(rgb.r, rgb.g, rgb.b)
      const skinLum = avgSkin ? luminance(avgSkin.r, avgSkin.g, avgSkin.b) : lum
      const skinSat = avgSkin ? saturationOf(avgSkin.r, avgSkin.g, avgSkin.b) : sat

      let edge = 0
      const right = grid[row * cols + Math.min(cols - 1, col + 1)]
      const down = grid[Math.min(rows - 1, row + 1) * cols + col]
      if (right) edge += Math.hypot(rgb.r - right.r, rgb.g - right.g, rgb.b - right.b)
      if (down) edge += Math.hypot(rgb.r - down.r, rgb.g - down.g, rgb.b - down.b)

      if (avgCorner && distCorner + 10 < distSkin && distCorner < 36 && !skinLike) continue
      if (skinLike && distSkin < 34 && Math.abs(lum - skinLum) < 28) {
        skinCells += 1
        continue
      }

      const contrast = distSkin + Math.abs(lum - skinLum) * 0.55 + Math.abs(sat - skinSat) * 42 + edge * 0.12
      const nailLike = (!skinLike && distSkin > 22) || distSkin > 38 || Math.abs(lum - skinLum) > 32 || Math.abs(sat - skinSat) > 0.16
      if (!nailLike || contrast < 28) {
        if (skinLike) skinCells += 1
        continue
      }

      const tipBias = ly > -half * 0.08 ? 1.08 : 0.92
      scores[row * cols + col] = contrast * tipBias
      nailCells += 1
    }
  }

  const visited = new Uint8Array(cols * rows)
  let bestCount = 0
  let bestWeight = 0
  let bestSumX = 0
  let bestSumY = 0
  let bestMinX = 0
  let bestMaxX = 0
  let bestMinY = 0
  let bestMaxY = 0

  for (let start = 0; start < scores.length; start += 1) {
    if (visited[start] || scores[start] <= 0) continue
    const stack = [start]
    visited[start] = 1
    let count = 0
    let weight = 0
    let sumX = 0
    let sumY = 0
    let minX = cols
    let maxX = 0
    let minY = rows
    let maxY = 0

    while (stack.length) {
      const index = stack.pop() as number
      const col = index % cols
      const row = Math.floor(index / cols)
      const score = scores[index] || 0
      const lx = -half + (col + 0.5) * ((half * 2) / cols)
      const ly = -half + (row + 0.5) * ((half * 2) / rows)
      count += 1
      weight += score
      sumX += lx * score
      sumY += ly * score
      minX = Math.min(minX, col)
      maxX = Math.max(maxX, col)
      minY = Math.min(minY, row)
      maxY = Math.max(maxY, row)

      const neighbors = [index - 1, index + 1, index - cols, index + cols]
      for (const next of neighbors) {
        if (next < 0 || next >= scores.length || visited[next] || scores[next] <= 0) continue
        const nextCol = next % cols
        if (Math.abs(nextCol - col) + Math.abs(Math.floor(next / cols) - row) !== 1) continue
        visited[next] = 1
        stack.push(next)
      }
    }

    if (count > bestCount || (count === bestCount && weight > bestWeight)) {
      bestCount = count
      bestWeight = weight
      bestSumX = sumX
      bestSumY = sumY
      bestMinX = minX
      bestMaxX = maxX
      bestMinY = minY
      bestMaxY = maxY
    }
  }

  const totalCells = cols * rows
  const nailRatio = nailCells / totalCells
  const skinRatio = skinCells / totalCells
  const bboxW = Math.max(1, bestMaxX - bestMinX + 1)
  const bboxH = Math.max(1, bestMaxY - bestMinY + 1)
  const fill = bestCount / (bboxW * bboxH)
  const compact = bestCount >= 10 && fill >= 0.28 && bboxW < cols * 0.86 && bboxH < rows * 0.9
  const mostlySkin = skinRatio > 0.62 && nailRatio < 0.08
  const thumbStrict = finger === 'thumb' ? 0.1 : 0.07
  const clearPlate = Boolean(avgSkin) && compact && !mostlySkin && nailRatio >= thumbStrict && bestWeight > 180

  if (!clearPlate || bestWeight <= 0) {
    return {
      center: fallback,
      cropSize,
      confidence: clamp(nailRatio * 2.4, 0, 0.45),
      clearPlate: false,
    }
  }

  const localCenter = { x: bestSumX / bestWeight, y: bestSumY / bestWeight }
  const bboxCenter = {
    x: -half + ((bestMinX + bestMaxX + 1) / 2) * ((half * 2) / cols),
    y: -half + ((bestMinY + bestMaxY + 1) / 2) * ((half * 2) / rows),
  }
  const blended = {
    x: localCenter.x * 0.62 + bboxCenter.x * 0.38,
    y: localCenter.y * 0.62 + bboxCenter.y * 0.38,
  }
  const refined = clampShift(fallback, localToImage(fallback, across, along, blended.x, blended.y), maxShift)
  const plateSpan = Math.max(bboxW, bboxH) * ((half * 2) / cols)
  const framed = clamp(plateSpan * 1.62, cropSize * 0.84, cropSize * 1.16)

  return {
    center: refined,
    cropSize: framed,
    confidence: clamp(0.45 + nailRatio * 1.8 + fill * 0.25, 0, 1),
    clearPlate: true,
  }
}

export function snapNailCenter(
  buffer: PixelBuffer,
  dip: Point,
  tip: Point,
  cropSize: number,
): Point {
  return refineNailPlate(buffer, dip, tip, cropSize).center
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
    const refined = buffer ? refineNailPlate(buffer, dip, tip, cropSize, finger.id) : null
    const center = refined?.center ?? geometric
    const angle = nailAxisAngle(dip, tip)
    tiles.push({
      finger: finger.id,
      label: finger.label,
      dip,
      tip,
      center,
      cropSize: refined?.cropSize ?? cropSize,
      angle,
      rotation: uprightRotation(angle),
      skipped: refined ? !refined.clearPlate : false,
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
