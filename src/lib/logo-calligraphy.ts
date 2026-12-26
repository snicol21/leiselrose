export const LOGO_SESSION_KEY = 'lr-logo-calligraphy'
export const LOGO_WRITE_END_MS = 920
export const LOGO_VINE_START_MS = 860
export const LOGO_VINE_END_MS = 1920
export const LOGO_BUD_START_MS = 1580
export const LOGO_BUD_END_MS = 2300
export const LOGO_SETTLE_MS = 2340
export const LOGO_ANIMATION_MS = 2620
export const LOGO_PEN_SPEED = 3.15
export const LOGO_STROKE_OVERLAP_MS = 72

export type CalligraphyPhase = 'write' | 'vine' | 'bloom' | 'settled'

export function calligraphyPhaseAt(elapsedMs: number): CalligraphyPhase {
  if (elapsedMs < LOGO_VINE_START_MS) return 'write'
  if (elapsedMs < LOGO_BUD_START_MS) return 'vine'
  if (elapsedMs < LOGO_SETTLE_MS) return 'bloom'
  return 'settled'
}

export function isWordmarkPixelVisible(r: number, g: number, b: number, a: number) {
  return a > 10 || r + g + b > 18
}

export function isPeachPixel(r: number, g: number, b: number, a: number) {
  // Warm letter anti-aliasing sits near r-b≈26; true vine/rose pigment is much warmer.
  return isWordmarkPixelVisible(r, g, b, a) && r - b >= 36 && r > 70
}

export function isLetterPixel(r: number, g: number, b: number, a: number) {
  return isWordmarkPixelVisible(r, g, b, a) && !isPeachPixel(r, g, b, a)
}

export function isVineArtworkPixel(
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a: number,
) {
  if (!isWordmarkPixelVisible(r, g, b, a)) return false
  if (isPeachPixel(r, g, b, a)) return true
  // Cream flourish under the L, plus white leaf/vine/rosebud highlights.
  if (y >= 266 && x <= 200) return true
  if (y >= 200) {
    const lLoop = (y <= 224 && x <= 180) || (y >= 210 && y <= 265 && x >= 150 && x <= 280)
    const rFlourish = (y <= 220 && x >= 430 && x <= 530) || (y <= 245 && x >= 560 && x <= 676)
    if (!lLoop && !rFlourish) return true
  }
  return false
}

export function shouldPlayCalligraphy(options: {
  reducedMotion: boolean
  seenInSession: boolean
  forceReplay?: boolean
}) {
  if (options.reducedMotion) return false
  if (options.forceReplay) return true
  return !options.seenInSession
}

export function clamp01(value: number) {
  return Math.min(1, Math.max(0, value))
}

export function easeInOutCubic(t: number) {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}

export function progressBetween(elapsedMs: number, startMs: number, endMs: number) {
  if (endMs <= startMs) return elapsedMs >= endMs ? 1 : 0
  return easeInOutCubic((elapsedMs - startMs) / (endMs - startMs))
}

export function linearBetween(elapsedMs: number, startMs: number, endMs: number) {
  if (endMs <= startMs) return elapsedMs >= endMs ? 1 : 0
  return clamp01((elapsedMs - startMs) / (endMs - startMs))
}

export function easeOutCubic(t: number) {
  const x = clamp01(t)
  return 1 - (1 - x) ** 3
}

export function cubicBezier(t: number, x1: number, y1: number, x2: number, y2: number) {
  const x = clamp01(t)
  if (x === 0 || x === 1) return x
  let guess = x
  for (let i = 0; i < 6; i += 1) {
    const u = 1 - guess
    const current = 3 * u * u * guess * x1 + 3 * u * guess * guess * x2 + guess * guess * guess
    const derivative = 3 * u * u * x1 + 6 * u * guess * (x2 - x1) + 3 * guess * guess * (1 - x2)
    if (Math.abs(derivative) < 1e-6) break
    guess = clamp01(guess - (current - x) / derivative)
  }
  const u = 1 - guess
  return 3 * u * u * guess * y1 + 3 * u * guess * guess * y2 + guess * guess * guess
}

export function easeStroke(t: number) {
  // Keep handwriting speed nearly constant so consecutive strokes do not stall.
  return cubicBezier(t, 0.22, 0.18, 0.78, 0.82)
}

export function strokeProgress(elapsedMs: number, startMs: number, endMs: number) {
  return easeStroke(linearBetween(elapsedMs, startMs, endMs))
}

export function penOpacityAt(progress: number, fadeOut = true) {
  const t = clamp01(progress)
  if (t <= 0 || t >= 1) return 0
  const fade = 0.1
  if (t < fade) return t / fade
  if (fadeOut && t > 1 - fade) return (1 - t) / fade
  return 1
}

export function polylineLength(points: ReadonlyArray<readonly [number, number]>) {
  let length = 0
  for (let i = 1; i < points.length; i += 1) {
    length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
  }
  return length
}

export function strokeDurationMs(points: ReadonlyArray<readonly [number, number]>, speed = LOGO_PEN_SPEED) {
  return Math.max(90, polylineLength(points) / speed)
}

export function pointAlong(
  points: ReadonlyArray<readonly [number, number]>,
  t: number,
): { x: number; y: number } {
  if (!points.length) return { x: 0, y: 0 }
  if (points.length === 1 || t <= 0) return { x: points[0][0], y: points[0][1] }
  if (t >= 1) {
    const last = points[points.length - 1]
    return { x: last[0], y: last[1] }
  }
  const lengths = [0]
  for (let i = 1; i < points.length; i += 1) {
    const dx = points[i][0] - points[i - 1][0]
    const dy = points[i][1] - points[i - 1][1]
    lengths.push(lengths[i - 1] + Math.hypot(dx, dy))
  }
  const target = lengths[lengths.length - 1] * t
  for (let i = 1; i < points.length; i += 1) {
    if (lengths[i] >= target) {
      const span = lengths[i] - lengths[i - 1] || 1
      const local = (target - lengths[i - 1]) / span
      return {
        x: points[i - 1][0] + (points[i][0] - points[i - 1][0]) * local,
        y: points[i - 1][1] + (points[i][1] - points[i - 1][1]) * local,
      }
    }
  }
  const last = points[points.length - 1]
  return { x: last[0], y: last[1] }
}
