'use client'

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import {
  LOGO_ANIMATION_MS,
  LOGO_BUD_END_MS,
  LOGO_BUD_START_MS,
  LOGO_SESSION_KEY,
  LOGO_SETTLE_MS,
  LOGO_STROKE_OVERLAP_MS,
  LOGO_VINE_END_MS,
  LOGO_VINE_START_MS,
  calligraphyPhaseAt,
  easeOutCubic,
  isVineArtworkPixel,
  isWordmarkPixelVisible,
  linearBetween,
  pointAlong,
  progressBetween,
  shouldPlayCalligraphy,
  strokeDurationMs,
} from '@/lib/logo-calligraphy'
import {
  LOGO_HEIGHT,
  LOGO_LEAVES,
  LOGO_ROSEBUD,
  LOGO_STROKES,
  LOGO_VIEWBOX,
  LOGO_WIDTH,
  LOGO_WORDMARK_SRC,
} from './logoWritePaths'

type LetterKey = 'L' | 'eisel' | 'dot' | 'R' | 'ose'
type SplitLayers = Record<LetterKey | 'vine', string>

type StrokeCue = {
  id: string
  d: string
  points: ReadonlyArray<readonly [number, number]>
  width: number
  start: number
  end: number
  group: LetterKey | 'cream' | 'vine'
}

const LETTER_KEYS: LetterKey[] = ['L', 'eisel', 'dot', 'R', 'ose']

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
    cues.push({ id, d: stroke.d, points: stroke.points, width, start, end, group })
    cursor = end - LOGO_STROKE_OVERLAP_MS
  }

  LOGO_STROKES.L.forEach((stroke, index) => pushStroke(`L${index}`, stroke, 26, 'L'))
  LOGO_STROKES.eisel.forEach((stroke, index) => pushStroke(`e${index}`, stroke, 24, 'eisel'))
  const dotStart = cursor + 20
  cues.push({
    id: 'dot',
    d: LOGO_STROKES.dot[0].d,
    points: LOGO_STROKES.dot[0].points,
    width: 16,
    start: dotStart,
    end: dotStart + 130,
    group: 'dot',
  })
  cursor = dotStart + 90
  LOGO_STROKES.R.forEach((stroke, index) => pushStroke(`R${index}`, stroke, 24, 'R'))
  LOGO_STROKES.ose.forEach((stroke, index) => pushStroke(`o${index}`, stroke, 24, 'ose'))

  const creamStart = Math.max(cursor - 20, LOGO_VINE_START_MS - 80)
  const creamDuration = strokeDurationMs(LOGO_STROKES.cream[0].points, 2.4)
  cues.push({
    id: 'cream',
    d: LOGO_STROKES.cream[0].d,
    points: LOGO_STROKES.cream[0].points,
    width: 20,
    start: creamStart,
    end: creamStart + creamDuration,
    group: 'cream',
  })
  const vineStart = creamStart + creamDuration - 70
  cues.push({
    id: 'vine',
    d: LOGO_STROKES.vine[0].d,
    points: LOGO_STROKES.vine[0].points,
    width: 24,
    start: vineStart,
    end: Math.max(vineStart + 420, LOGO_VINE_END_MS),
    group: 'vine',
  })
  return cues
}

const STROKE_CUES = buildStrokeCues()

let playDecision: boolean | null = null

function decidePlay() {
  if (playDecision !== null) return playDecision
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const seen = sessionStorage.getItem(LOGO_SESSION_KEY) === '1'
  playDecision = shouldPlayCalligraphy({ reducedMotion: reduced, seenInSession: seen })
  if (playDecision) sessionStorage.setItem(LOGO_SESSION_KEY, '1')
  return playDecision
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Failed to load ${src}`))
    image.src = src
  })
}

function canvasToUrl(canvas: HTMLCanvasElement) {
  return canvas.toDataURL('image/png')
}

function letterKeyFor(cx: number, cy: number, count: number): LetterKey {
  if (count < 220 && cy < 130 && cx > 260 && cx < 310) return 'dot'
  if (cy >= 200 && cx <= 280) return 'L'
  if (cx < 200) return 'L'
  if (cx < 420) return 'eisel'
  if (cx < 680) return 'R'
  return 'ose'
}

function floodLetterKey(
  letterMask: Uint8Array,
  width: number,
  height: number,
  start: number,
  seen: Uint8Array,
): { key: LetterKey; pixels: number[] } {
  const stack = [start]
  const pixels: number[] = []
  seen[start] = 1
  let sumX = 0
  let sumY = 0
  while (stack.length) {
    const index = stack.pop() as number
    pixels.push(index)
    const x = index % width
    const y = (index / width) | 0
    sumX += x
    sumY += y
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const next = ny * width + nx
        if (seen[next] || !letterMask[next]) continue
        seen[next] = 1
        stack.push(next)
      }
    }
  }
  return { key: letterKeyFor(sumX / pixels.length, sumY / pixels.length, pixels.length), pixels }
}

async function splitWordmarkLayers(): Promise<SplitLayers> {
  const image = await loadImage(LOGO_WORDMARK_SRC)
  const canvas = document.createElement('canvas')
  canvas.width = LOGO_WIDTH
  canvas.height = LOGO_HEIGHT
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas unsupported')
  ctx.drawImage(image, 0, 0, LOGO_WIDTH, LOGO_HEIGHT)
  const source = ctx.getImageData(0, 0, LOGO_WIDTH, LOGO_HEIGHT)
  const { data } = source
  const seen = new Uint8Array(LOGO_WIDTH * LOGO_HEIGHT)
  const buckets: Record<LetterKey | 'vine', ImageData> = {
    L: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
    eisel: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
    dot: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
    R: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
    ose: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
    vine: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
  }

  const letterMask = new Uint8Array(LOGO_WIDTH * LOGO_HEIGHT)
  for (let i = 0; i < LOGO_WIDTH * LOGO_HEIGHT; i += 1) {
    const offset = i * 4
    const x = i % LOGO_WIDTH
    const y = (i / LOGO_WIDTH) | 0
    const r = data[offset]
    const g = data[offset + 1]
    const b = data[offset + 2]
    const alpha = data[offset + 3]
    if (!isWordmarkPixelVisible(r, g, b, alpha)) continue
    if (isVineArtworkPixel(x, y, r, g, b, alpha)) {
      buckets.vine.data[offset] = r
      buckets.vine.data[offset + 1] = g
      buckets.vine.data[offset + 2] = b
      buckets.vine.data[offset + 3] = alpha
    } else {
      letterMask[i] = 1
    }
  }

  for (let i = 0; i < LOGO_WIDTH * LOGO_HEIGHT; i += 1) {
    if (seen[i] || !letterMask[i]) continue
    const { key, pixels } = floodLetterKey(letterMask, LOGO_WIDTH, LOGO_HEIGHT, i, seen)
    const target = buckets[key].data
    for (const pixel of pixels) {
      const p = pixel * 4
      target[p] = data[p]
      target[p + 1] = data[p + 1]
      target[p + 2] = data[p + 2]
      target[p + 3] = data[p + 3]
    }
  }

  const urls = {} as SplitLayers
  for (const key of [...LETTER_KEYS, 'vine'] as Array<LetterKey | 'vine'>) {
    const layer = document.createElement('canvas')
    layer.width = LOGO_WIDTH
    layer.height = LOGO_HEIGHT
    const layerCtx = layer.getContext('2d')
    if (!layerCtx) throw new Error('Canvas unsupported')
    layerCtx.putImageData(buckets[key], 0, 0)
    urls[key] = canvasToUrl(layer)
  }
  return urls
}

function StaticWordmark() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={LOGO_WORDMARK_SRC}
      alt="Leisel Rose"
      className="lr-logo-img"
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
    />
  )
}

function cueEnd(key: LetterKey) {
  if (key === 'dot') return STROKE_CUES.find((cue) => cue.id === 'dot')?.end ?? 0
  return Math.max(...STROKE_CUES.filter((cue) => cue.group === key).map((cue) => cue.end))
}

function leafStart(cx: number) {
  const vine = STROKE_CUES.find((cue) => cue.id === 'vine')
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

export function BloomLogo() {
  const reactId = useId().replace(/:/g, '')
  const shouldPlay = useSyncExternalStore(
    () => () => {},
    decidePlay,
    () => true,
  )
  const [mode, setMode] = useState<'pending' | 'static' | 'animate'>('pending')
  const [layers, setLayers] = useState<SplitLayers | null>(null)
  const [runId, setRunId] = useState(0)
  const [forcePlay, setForcePlay] = useState(false)
  const play = shouldPlay || forcePlay
  const stageRef = useRef<SVGSVGElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const modeRef = useRef(mode)
  const elapsedRef = useRef(0)

  const startAnimation = useCallback(() => {
    elapsedRef.current = 0
    modeRef.current = 'animate'
    setRunId((value) => value + 1)
    setMode('animate')
  }, [])

  useEffect(() => {
    if (!shouldPlay) return
    let cancelled = false
    splitWordmarkLayers()
      .then((next) => {
        if (cancelled) return
        setLayers(next)
        startAnimation()
      })
      .catch(() => {
        if (!cancelled) {
          modeRef.current = 'static'
          setMode('static')
        }
      })
    return () => {
      cancelled = true
    }
  }, [shouldPlay, startAnimation])

  useEffect(() => {
    if (mode !== 'animate' || !layers) return
    const stage = stageRef.current
    const button = buttonRef.current
    if (!stage) return

    const startedAt = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const elapsed = now - startedAt
      elapsedRef.current = elapsed
      paintCalligraphy(stage, elapsed)
      if (button) button.dataset.logoPhase = calligraphyPhaseAt(elapsed)
      if (elapsed < LOGO_ANIMATION_MS) frame = requestAnimationFrame(tick)
      else {
        modeRef.current = 'static'
        setMode('static')
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [mode, runId, layers])

  const replay = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (modeRef.current === 'animate' && elapsedRef.current < LOGO_SETTLE_MS) return
    setForcePlay(true)
    if (!layers) {
      splitWordmarkLayers()
        .then((next) => {
          setLayers(next)
          startAnimation()
        })
        .catch(() => {
          modeRef.current = 'static'
          setMode('static')
        })
      return
    }
    startAnimation()
  }

  const showStatic = !play || mode === 'static' || (mode !== 'animate' && !layers)
  if (showStatic || mode !== 'animate' || !layers) {
    return (
      <button
        ref={buttonRef}
        type="button"
        className={`lr-logo lr-logo-hero lr-logo-replay${shouldPlay && mode === 'pending' ? ' is-pending' : ''}`}
        onClick={replay}
        aria-label="Leisel Rose"
      >
        <StaticWordmark />
      </button>
    )
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      className="lr-logo lr-logo-hero lr-logo-replay is-writing"
      onClick={replay}
      aria-label="Leisel Rose"
      data-logo-phase="write"
    >
      <svg
        ref={stageRef}
        className="lr-logo-stage"
        viewBox={LOGO_VIEWBOX}
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        aria-hidden="true"
      >
        <defs>
          {LETTER_KEYS.map((key) => (
            <mask key={key} id={`${reactId}-${key}`} maskUnits="userSpaceOnUse" x="0" y="0" width={LOGO_WIDTH} height={LOGO_HEIGHT}>
              <rect width={LOGO_WIDTH} height={LOGO_HEIGHT} fill="black" />
              {STROKE_CUES.filter((cue) => cue.group === key && cue.id !== 'dot').map((cue) => (
                <path
                  key={cue.id}
                  data-stroke={cue.id}
                  d={cue.d}
                  pathLength={1}
                  fill="none"
                  stroke="white"
                  strokeWidth={cue.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={1}
                  strokeDashoffset={1}
                />
              ))}
              {key === 'dot' ? <circle data-dot="1" cx="284" cy="108" r="0" fill="white" /> : null}
              <rect data-fill={key} width={LOGO_WIDTH} height={LOGO_HEIGHT} fill="white" opacity="0" />
            </mask>
          ))}
          <mask id={`${reactId}-vine`} maskUnits="userSpaceOnUse" x="0" y="0" width={LOGO_WIDTH} height={LOGO_HEIGHT}>
            <rect width={LOGO_WIDTH} height={LOGO_HEIGHT} fill="black" />
            {STROKE_CUES.filter((cue) => cue.group === 'cream' || cue.group === 'vine').map((cue) => (
              <path
                key={cue.id}
                data-stroke={cue.id}
                d={cue.d}
                pathLength={1}
                fill="none"
                stroke="white"
                strokeWidth={cue.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={1}
                strokeDashoffset={1}
              />
            ))}
            {LOGO_LEAVES.map((leaf) => (
              <circle
                key={`${leaf.cx}-${leaf.cy}`}
                data-leaf={`${leaf.cx}`}
                data-leaf-r={leaf.r}
                cx={leaf.cx}
                cy={leaf.cy}
                r="0"
                fill="white"
                opacity="0"
              />
            ))}
            <circle data-bud="1" cx={LOGO_ROSEBUD.cx} cy={LOGO_ROSEBUD.cy} r="0" fill="white" />
            <rect data-vine-fill="1" width={LOGO_WIDTH} height={LOGO_HEIGHT} fill="white" opacity="0" />
          </mask>
        </defs>

        {LETTER_KEYS.map((key) => (
          <image
            key={key}
            data-layer={key}
            href={layers[key]}
            width={LOGO_WIDTH}
            height={LOGO_HEIGHT}
            mask={`url(#${reactId}-${key})`}
          />
        ))}
        <image
          data-layer="vine"
          href={layers.vine}
          width={LOGO_WIDTH}
          height={LOGO_HEIGHT}
          mask={`url(#${reactId}-vine)`}
        />
        <g data-aura="1" opacity="0">
          <circle data-aura-core="1" cx={LOGO_ROSEBUD.cx} cy={LOGO_ROSEBUD.cy} r="18" fill="#F4B2A1" opacity="0.28" />
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <circle key={angle} data-spark={angle} cx={LOGO_ROSEBUD.cx} cy={LOGO_ROSEBUD.cy} r="1.8" fill="#F4B2A1" />
          ))}
        </g>
        <circle data-pen="1" cx="0" cy="0" r="2.6" fill="#FFFFFF" opacity="0" />
        <circle data-pen-glow="1" cx="0" cy="0" r="6.5" fill="#FFFFFF" opacity="0" />
        <image data-master="1" href={LOGO_WORDMARK_SRC} width={LOGO_WIDTH} height={LOGO_HEIGHT} opacity="0" />
      </svg>
    </button>
  )
}

function paintCalligraphy(stage: SVGSVGElement, elapsed: number) {
  for (const cue of STROKE_CUES) {
    const path = stage.querySelector<SVGPathElement>(`[data-stroke="${cue.id}"]`)
    if (!path) continue
    const drawn = cue.id === 'dot' ? 0 : linearBetween(elapsed, cue.start, cue.end)
    path.style.strokeDashoffset = String(1 - drawn)
  }

  const dot = STROKE_CUES.find((cue) => cue.id === 'dot')
  const dotEl = stage.querySelector<SVGCircleElement>('[data-dot="1"]')
  if (dot && dotEl) {
    const appear = easeOutCubic(linearBetween(elapsed, dot.start, dot.end))
    dotEl.setAttribute('r', String(8 * appear))
  }

  for (const key of LETTER_KEYS) {
    const fill = stage.querySelector<SVGRectElement>(`[data-fill="${key}"]`)
    if (!fill) continue
    fill.style.opacity = String(linearBetween(elapsed, cueEnd(key), cueEnd(key) + 140))
  }

  for (const leaf of LOGO_LEAVES) {
    const node = stage.querySelector<SVGCircleElement>(`[data-leaf="${leaf.cx}"]`)
    if (!node) continue
    const start = leafStart(leaf.cx)
    const appear = easeOutCubic(linearBetween(elapsed, start, start + 280))
    node.setAttribute('r', String(leaf.r * (0.35 + 0.65 * appear)))
    node.style.opacity = String(appear)
  }

  const budProgress = easeOutCubic(linearBetween(elapsed, LOGO_BUD_START_MS, LOGO_BUD_END_MS))
  const bud = stage.querySelector<SVGCircleElement>('[data-bud="1"]')
  if (bud) bud.setAttribute('r', String(LOGO_ROSEBUD.r * budProgress * budScaleAt(budProgress)))

  const vine = STROKE_CUES.find((cue) => cue.id === 'vine')
  const vineFill = stage.querySelector<SVGRectElement>('[data-vine-fill="1"]')
  if (vine && vineFill) {
    vineFill.style.opacity = String(linearBetween(elapsed, vine.end, vine.end + 160))
  }

  const aura = stage.querySelector<SVGGElement>('[data-aura="1"]')
  if (aura) {
    const glow = budProgress > 0 && budProgress < 1 ? 0.7 * (1 - budProgress) : 0
    aura.style.opacity = String(glow)
    const core = stage.querySelector<SVGCircleElement>('[data-aura-core="1"]')
    if (core) core.setAttribute('r', String(16 + 24 * budProgress))
    for (const angle of [0, 60, 120, 180, 240, 300]) {
      const spark = stage.querySelector<SVGCircleElement>(`[data-spark="${angle}"]`)
      if (!spark) continue
      const rad = (angle * Math.PI) / 180
      const dist = 14 + 22 * budProgress
      spark.setAttribute('cx', String(LOGO_ROSEBUD.cx + Math.cos(rad) * dist))
      spark.setAttribute('cy', String(LOGO_ROSEBUD.cy + Math.sin(rad) * dist))
    }
  }

  const activeCue = [...STROKE_CUES].reverse().find((cue) => cue.id !== 'dot' && elapsed >= cue.start && elapsed <= cue.end)
  const pen = stage.querySelector<SVGCircleElement>('[data-pen="1"]')
  const glow = stage.querySelector<SVGCircleElement>('[data-pen-glow="1"]')
  if (pen && glow) {
    if (activeCue) {
      const t = linearBetween(elapsed, activeCue.start, activeCue.end)
      const point = pointAlong(activeCue.points, t)
      pen.setAttribute('cx', String(point.x))
      pen.setAttribute('cy', String(point.y))
      glow.setAttribute('cx', String(point.x))
      glow.setAttribute('cy', String(point.y))
      const visible = t > 0.01 && t < 0.99 ? 1 : 0
      pen.style.opacity = String(0.95 * visible)
      glow.style.opacity = String(0.22 * visible)
    } else {
      pen.style.opacity = '0'
      glow.style.opacity = '0'
    }
  }

  const settle = progressBetween(elapsed, LOGO_SETTLE_MS, LOGO_ANIMATION_MS)
  stage.querySelectorAll<SVGImageElement>('[data-layer]').forEach((node) => {
    node.style.opacity = String(1 - settle)
  })
  const master = stage.querySelector<SVGImageElement>('[data-master="1"]')
  if (master) master.style.opacity = String(settle)
}
