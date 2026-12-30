import {
  LOGO_ANIMATION_MS,
  LOGO_BUD_END_MS,
  LOGO_BUD_START_MS,
  LOGO_SETTLE_MS,
  LOGO_STROKE_OVERLAP_MS,
  LOGO_VINE_END_MS,
  LOGO_VINE_START_MS,
  easeInOutCubic,
  easeOutCubic,
  linearBetween,
  penOpacityAt,
  progressBetween,
  strokeDurationMs,
  strokeProgress,
} from '@/lib/logo-calligraphy'
import { LETTER_KEYS, type LetterKey, type LogoLayerBitmaps } from '@/lib/logo-layers'
import {
  LOGO_HEIGHT,
  LOGO_LEAVES,
  LOGO_ROSEBUD,
  LOGO_STROKES,
  LOGO_WIDTH,
} from '@/components/logoWritePaths'

export type StrokeCue = {
  id: string
  d: string
  width: number
  start: number
  end: number
  group: LetterKey | 'cream' | 'vine'
}

type PreparedStroke = StrokeCue & {
  path: Path2D
  length: number
  probe: SVGPathElement
}

export type LogoPaintAssets = {
  layers: LogoLayerBitmaps
  master: ImageBitmap
  strokes: PreparedStroke[]
}

function buildStrokeCues(): StrokeCue[] {
  const cues: StrokeCue[] = []
  let cursor = 0
  const pushStroke = (
    id: string,
    stroke: { d: string; points: ReadonlyArray<readonly [number, number]> },
    width: number,
    group: StrokeCue['group'],
  ) => {
    const duration = strokeDurationMs(stroke.points)
    const start = cursor
    const end = start + duration
    cues.push({ id, d: stroke.d, width, start, end, group })
    cursor = end - LOGO_STROKE_OVERLAP_MS
  }

  LOGO_STROKES.L.forEach((stroke, index) => pushStroke(`L${index}`, stroke, 34, 'L'))
  LOGO_STROKES.eisel.forEach((stroke, index) => pushStroke(`e${index}`, stroke, 32, 'eisel'))
  const dotStart = cursor + 20
  cues.push({
    id: 'dot',
    d: LOGO_STROKES.dot[0].d,
    width: 16,
    start: dotStart,
    end: dotStart + 130,
    group: 'dot',
  })
  cursor = dotStart + 90
  LOGO_STROKES.R.forEach((stroke, index) => pushStroke(`R${index}`, stroke, 32, 'R'))
  LOGO_STROKES.ose.forEach((stroke, index) => pushStroke(`o${index}`, stroke, 32, 'ose'))

  const creamStart = Math.max(0, cursor - 20)
  const creamDuration = strokeDurationMs(LOGO_STROKES.cream[0].points, 2.4)
  cues.push({
    id: 'cream',
    d: LOGO_STROKES.cream[0].d,
    width: 28,
    start: creamStart,
    end: creamStart + creamDuration,
    group: 'cream',
  })
  const vineStart = creamStart + creamDuration - 70
  cues.push({
    id: 'vine',
    d: LOGO_STROKES.vine[0].d,
    width: 32,
    start: vineStart,
    end: Math.max(vineStart + 420, LOGO_VINE_END_MS),
    group: 'vine',
  })
  return cues
}

export const STROKE_CUES = buildStrokeCues()

function cueEnd(cues: StrokeCue[], key: LetterKey) {
  if (key === 'dot') return cues.find((cue) => cue.id === 'dot')?.end ?? 0
  return Math.max(...cues.filter((cue) => cue.group === key).map((cue) => cue.end))
}

function leafStart(cx: number, vine: StrokeCue | undefined) {
  const vineStart = vine?.start ?? LOGO_VINE_START_MS
  const vineEnd = vine?.end ?? LOGO_VINE_END_MS
  const t = Math.min(1, Math.max(0, (cx - 238) / (755 - 238)))
  return vineStart + t * (vineEnd - vineStart) - 30
}

function budScaleAt(progress: number) {
  if (progress <= 0) return 0.88
  if (progress < 0.72) return 0.88 + 0.18 * (progress / 0.72)
  return 1.06 - 0.06 * ((progress - 0.72) / 0.28)
}

function makeProbe(d: string) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', d)
  svg.appendChild(path)
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.style.position = 'absolute'
  svg.style.opacity = '0'
  svg.style.pointerEvents = 'none'
  document.body.appendChild(svg)
  return { svg, path, length: Math.max(1, path.getTotalLength()) }
}

export function prepareLogoPaint(layers: LogoLayerBitmaps, master: ImageBitmap): LogoPaintAssets {
  const strokes = STROKE_CUES.map((cue) => {
    const probe = makeProbe(cue.d)
    return {
      ...cue,
      path: new Path2D(cue.d),
      length: probe.length,
      probe: probe.path,
    }
  })
  return { layers, master, strokes }
}

export function releaseLogoPaint(assets: LogoPaintAssets | null) {
  if (!assets) return
  for (const stroke of assets.strokes) {
    stroke.probe.ownerSVGElement?.remove()
  }
}

function makeCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = LOGO_WIDTH
  canvas.height = LOGO_HEIGHT
  return canvas
}

export type LogoPaintSurfaces = {
  mask: HTMLCanvasElement
  layer: HTMLCanvasElement
}

export function createPaintSurfaces(): LogoPaintSurfaces {
  return { mask: makeCanvas(), layer: makeCanvas() }
}

function drawStroke(ctx: CanvasRenderingContext2D, stroke: PreparedStroke, progress: number) {
  if (progress <= 0) return
  ctx.save()
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = stroke.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (progress >= 1) {
    ctx.setLineDash([])
  } else {
    const drawn = stroke.length * progress
    ctx.setLineDash([drawn, stroke.length + stroke.width])
  }
  ctx.stroke(stroke.path)
  ctx.restore()
}

function paintLetterMask(
  ctx: CanvasRenderingContext2D,
  assets: LogoPaintAssets,
  key: LetterKey,
  elapsed: number,
) {
  ctx.clearRect(0, 0, LOGO_WIDTH, LOGO_HEIGHT)
  for (const stroke of assets.strokes) {
    if (stroke.group !== key || stroke.id === 'dot') continue
    drawStroke(ctx, stroke, strokeProgress(elapsed, stroke.start, stroke.end))
  }
  if (key === 'dot') {
    const dot = assets.strokes.find((stroke) => stroke.id === 'dot')
    if (dot) {
      const appear = easeOutCubic(linearBetween(elapsed, dot.start, dot.end))
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(284, 108, 8 * appear, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const fillStart = Math.max(0, cueEnd(assets.strokes, key) - 80)
  const fill = easeInOutCubic(linearBetween(elapsed, fillStart, fillStart + 180))
  if (fill > 0) {
    ctx.globalAlpha = fill
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, LOGO_WIDTH, LOGO_HEIGHT)
    ctx.globalAlpha = 1
  }
}

function paintVineMask(ctx: CanvasRenderingContext2D, assets: LogoPaintAssets, elapsed: number) {
  ctx.clearRect(0, 0, LOGO_WIDTH, LOGO_HEIGHT)
  const vine = assets.strokes.find((stroke) => stroke.id === 'vine')
  for (const stroke of assets.strokes) {
    if (stroke.group !== 'cream' && stroke.group !== 'vine') continue
    drawStroke(ctx, stroke, strokeProgress(elapsed, stroke.start, stroke.end))
  }
  for (const leaf of LOGO_LEAVES) {
    const start = leafStart(leaf.cx, vine)
    const appear = easeOutCubic(linearBetween(elapsed, start, start + 280))
    if (appear <= 0) continue
    ctx.globalAlpha = appear
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(leaf.cx, leaf.cy, leaf.r * (0.35 + 0.65 * appear), 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }
  const budProgress = easeOutCubic(linearBetween(elapsed, LOGO_BUD_START_MS, LOGO_BUD_END_MS))
  if (budProgress > 0) {
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(LOGO_ROSEBUD.cx, LOGO_ROSEBUD.cy, LOGO_ROSEBUD.r * budProgress * budScaleAt(budProgress), 0, Math.PI * 2)
    ctx.fill()
  }
  if (vine) {
    const fill = easeInOutCubic(linearBetween(elapsed, vine.end, vine.end + 160))
    if (fill > 0) {
      ctx.globalAlpha = fill
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, LOGO_WIDTH, LOGO_HEIGHT)
      ctx.globalAlpha = 1
    }
  }
}

function compositeLayer(
  dest: CanvasRenderingContext2D,
  surfaces: LogoPaintSurfaces,
  bitmap: ImageBitmap,
  opacity: number,
) {
  if (opacity <= 0) return
  const layerCtx = surfaces.layer.getContext('2d')
  if (!layerCtx) return
  layerCtx.clearRect(0, 0, LOGO_WIDTH, LOGO_HEIGHT)
  layerCtx.globalCompositeOperation = 'source-over'
  layerCtx.drawImage(bitmap, 0, 0, LOGO_WIDTH, LOGO_HEIGHT)
  layerCtx.globalCompositeOperation = 'destination-in'
  layerCtx.drawImage(surfaces.mask, 0, 0)
  layerCtx.globalCompositeOperation = 'source-over'
  dest.save()
  dest.globalAlpha = opacity
  dest.drawImage(surfaces.layer, 0, 0)
  dest.restore()
}

function activeStroke(assets: LogoPaintAssets, elapsed: number) {
  for (let i = assets.strokes.length - 1; i >= 0; i -= 1) {
    const stroke = assets.strokes[i]
    if (stroke && elapsed >= stroke.start && elapsed <= stroke.end) return stroke
  }
  return null
}

export function paintLogoFrame(
  dest: CanvasRenderingContext2D,
  assets: LogoPaintAssets,
  surfaces: LogoPaintSurfaces,
  elapsed: number,
) {
  dest.clearRect(0, 0, LOGO_WIDTH, LOGO_HEIGHT)
  const settle = progressBetween(elapsed, LOGO_SETTLE_MS, LOGO_ANIMATION_MS)
  const layerOpacity = 1 - settle
  const maskCtx = surfaces.mask.getContext('2d')
  if (!maskCtx) return

  if (layerOpacity > 0) {
    for (const key of LETTER_KEYS) {
      paintLetterMask(maskCtx, assets, key, elapsed)
      compositeLayer(dest, surfaces, assets.layers[key], layerOpacity)
    }
    paintVineMask(maskCtx, assets, elapsed)
    compositeLayer(dest, surfaces, assets.layers.vine, layerOpacity)

    const budProgress = easeOutCubic(linearBetween(elapsed, LOGO_BUD_START_MS, LOGO_BUD_END_MS))
    if (budProgress > 0 && budProgress < 1) {
      dest.save()
      dest.globalAlpha = 0.7 * (1 - budProgress) * layerOpacity
      dest.fillStyle = '#F4B2A1'
      dest.beginPath()
      dest.arc(LOGO_ROSEBUD.cx, LOGO_ROSEBUD.cy, 16 + 24 * budProgress, 0, Math.PI * 2)
      dest.fill()
      dest.globalAlpha = 0.55 * (1 - budProgress) * layerOpacity
      for (const angle of [0, 60, 120, 180, 240, 300]) {
        const rad = (angle * Math.PI) / 180
        const dist = 14 + 22 * budProgress
        dest.beginPath()
        dest.arc(
          LOGO_ROSEBUD.cx + Math.cos(rad) * dist,
          LOGO_ROSEBUD.cy + Math.sin(rad) * dist,
          1.8,
          0,
          Math.PI * 2,
        )
        dest.fill()
      }
      dest.restore()
    }

    const stroke = activeStroke(assets, elapsed)
    if (stroke) {
      const raw = linearBetween(elapsed, stroke.start, stroke.end)
      const writingStroke = stroke.group !== 'cream' && stroke.group !== 'vine'
      const laterWriting = assets.strokes.some(
        (candidate) =>
          candidate.group !== 'cream' &&
          candidate.group !== 'vine' &&
          candidate.start > stroke.start &&
          candidate.start < stroke.end + 24,
      )
      const opacity = penOpacityAt(raw, !(writingStroke && laterWriting)) * layerOpacity
      if (opacity > 0) {
        const point =
          stroke.id === 'dot'
            ? { x: 284, y: 108 }
            : stroke.probe.getPointAtLength(stroke.length * strokeProgress(elapsed, stroke.start, stroke.end))
        dest.save()
        dest.globalAlpha = 0.22 * opacity
        dest.fillStyle = '#FFFFFF'
        dest.beginPath()
        dest.arc(point.x, point.y, 6.5, 0, Math.PI * 2)
        dest.fill()
        dest.globalAlpha = 0.95 * opacity
        dest.beginPath()
        dest.arc(point.x, point.y, 2.6, 0, Math.PI * 2)
        dest.fill()
        dest.restore()
      }
    }
  }

  if (settle > 0) {
    dest.save()
    dest.globalAlpha = settle
    dest.drawImage(assets.master, 0, 0, LOGO_WIDTH, LOGO_HEIGHT)
    dest.restore()
  }
}
