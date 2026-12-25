'use client'

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import {
  LOGO_ANIMATION_MS,
  LOGO_BUD_END_MS,
  LOGO_BUD_START_MS,
  LOGO_SESSION_KEY,
  LOGO_SETTLE_MS,
  LOGO_VINE_END_MS,
  LOGO_VINE_START_MS,
  calligraphyPhaseAt,
  isVineArtworkPixel,
  isWordmarkPixelVisible,
  pointAlong,
  progressBetween,
  shouldPlayCalligraphy,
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

const STROKE_CUES: StrokeCue[] = [
  { id: 'L0', d: LOGO_STROKES.L[0].d, points: LOGO_STROKES.L[0].points, width: 24, start: 0, end: 280, group: 'L' },
  { id: 'L1', d: LOGO_STROKES.L[1].d, points: LOGO_STROKES.L[1].points, width: 24, start: 220, end: 400, group: 'L' },
  { id: 'L2', d: LOGO_STROKES.L[2].d, points: LOGO_STROKES.L[2].points, width: 22, start: 360, end: 500, group: 'L' },
  { id: 'L3', d: LOGO_STROKES.L[3].d, points: LOGO_STROKES.L[3].points, width: 22, start: 470, end: 620, group: 'L' },
  { id: 'e0', d: LOGO_STROKES.eisel[0].d, points: LOGO_STROKES.eisel[0].points, width: 22, start: 560, end: 720, group: 'eisel' },
  { id: 'e1', d: LOGO_STROKES.eisel[1].d, points: LOGO_STROKES.eisel[1].points, width: 20, start: 700, end: 840, group: 'eisel' },
  { id: 'e2', d: LOGO_STROKES.eisel[2].d, points: LOGO_STROKES.eisel[2].points, width: 22, start: 820, end: 980, group: 'eisel' },
  { id: 'e3', d: LOGO_STROKES.eisel[3].d, points: LOGO_STROKES.eisel[3].points, width: 22, start: 960, end: 1120, group: 'eisel' },
  { id: 'e4', d: LOGO_STROKES.eisel[4].d, points: LOGO_STROKES.eisel[4].points, width: 22, start: 1100, end: 1260, group: 'eisel' },
  { id: 'R0', d: LOGO_STROKES.R[0].d, points: LOGO_STROKES.R[0].points, width: 22, start: 1340, end: 1450, group: 'R' },
  { id: 'R1', d: LOGO_STROKES.R[1].d, points: LOGO_STROKES.R[1].points, width: 22, start: 1430, end: 1520, group: 'R' },
  { id: 'R2', d: LOGO_STROKES.R[2].d, points: LOGO_STROKES.R[2].points, width: 20, start: 1500, end: 1570, group: 'R' },
  { id: 'R3', d: LOGO_STROKES.R[3].d, points: LOGO_STROKES.R[3].points, width: 22, start: 1550, end: 1630, group: 'R' },
  { id: 'o0', d: LOGO_STROKES.ose[0].d, points: LOGO_STROKES.ose[0].points, width: 22, start: 1610, end: 1660, group: 'ose' },
  { id: 'o1', d: LOGO_STROKES.ose[1].d, points: LOGO_STROKES.ose[1].points, width: 22, start: 1650, end: 1700, group: 'ose' },
  { id: 'o2', d: LOGO_STROKES.ose[2].d, points: LOGO_STROKES.ose[2].points, width: 22, start: 1690, end: 1740, group: 'ose' },
  { id: 'cream', d: LOGO_STROKES.cream[0].d, points: LOGO_STROKES.cream[0].points, width: 18, start: 1550, end: 1780, group: 'cream' },
  { id: 'vine', d: LOGO_STROKES.vine[0].d, points: LOGO_STROKES.vine[0].points, width: 22, start: 1680, end: LOGO_VINE_END_MS, group: 'vine' },
]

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

export function BloomLogo() {
  const reactId = useId().replace(/:/g, '')
  const shouldPlay = useSyncExternalStore(
    () => () => {},
    decidePlay,
    () => true,
  )
  const [mode, setMode] = useState<'pending' | 'static' | 'animate'>('pending')
  const [layers, setLayers] = useState<SplitLayers | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [runId, setRunId] = useState(0)
  const [forcePlay, setForcePlay] = useState(false)
  const startedAt = useRef(0)
  const play = shouldPlay || forcePlay

  const startAnimation = useCallback(() => {
    setElapsed(0)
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
        if (!cancelled) setMode('static')
      })
    return () => {
      cancelled = true
    }
  }, [shouldPlay, startAnimation])

  useEffect(() => {
    if (mode !== 'animate') return
    startedAt.current = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const next = now - startedAt.current
      setElapsed(next)
      if (next < LOGO_ANIMATION_MS) frame = requestAnimationFrame(tick)
      else setMode('static')
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [mode, runId])

  const replay = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (mode === 'animate' && elapsed < LOGO_SETTLE_MS) return
    setForcePlay(true)
    if (!layers) {
      splitWordmarkLayers()
        .then((next) => {
          setLayers(next)
          startAnimation()
        })
        .catch(() => setMode('static'))
      return
    }
    startAnimation()
  }

  const showStatic = !play || mode === 'static' || (mode !== 'animate' && !layers)
  if (showStatic || mode !== 'animate' || !layers) {
    return (
      <button
        type="button"
        className={`lr-logo lr-logo-hero lr-logo-replay${shouldPlay && mode === 'pending' ? ' is-pending' : ''}`}
        onClick={replay}
        aria-label="Leisel Rose"
      >
        <StaticWordmark />
      </button>
    )
  }

  const phase = calligraphyPhaseAt(elapsed)
  const settle = progressBetween(elapsed, LOGO_SETTLE_MS, LOGO_ANIMATION_MS)
  const vineProgress = progressBetween(elapsed, LOGO_VINE_START_MS, LOGO_VINE_END_MS)
  const budProgress = progressBetween(elapsed, LOGO_BUD_START_MS, LOGO_BUD_END_MS)
  const budScale =
    budProgress <= 0 ? 0.85 : budProgress < 0.7 ? 0.85 + 0.18 * (budProgress / 0.7) : 1.03 - 0.03 * ((budProgress - 0.7) / 0.3)
  const activeCue = [...STROKE_CUES].reverse().find((cue) => elapsed >= cue.start && elapsed <= cue.end + 40)
  let pen = { x: 0, y: 0, visible: false }
  if (activeCue) {
    const t = progressBetween(elapsed, activeCue.start, activeCue.end)
    const point = pointAlong(activeCue.points, t)
    pen = { x: point.x, y: point.y, visible: t > 0 && t < 1 }
  }

  return (
    <button
      type="button"
      className="lr-logo lr-logo-hero lr-logo-replay is-writing"
      onClick={replay}
      aria-label="Leisel Rose"
      data-logo-phase={phase}
    >
      <svg className="lr-logo-stage" viewBox={LOGO_VIEWBOX} width={LOGO_WIDTH} height={LOGO_HEIGHT} aria-hidden="true">
        <defs>
          {LETTER_KEYS.map((key) => (
            <mask key={key} id={`${reactId}-${key}`} maskUnits="userSpaceOnUse" x="0" y="0" width={LOGO_WIDTH} height={LOGO_HEIGHT}>
              <rect width={LOGO_WIDTH} height={LOGO_HEIGHT} fill="black" />
              {STROKE_CUES.filter((cue) => cue.group === key).map((cue) => {
                const drawn = progressBetween(elapsed, cue.start, cue.end)
                return (
                  <path
                    key={cue.id}
                    d={cue.d}
                    pathLength={1}
                    fill="none"
                    stroke="white"
                    strokeWidth={cue.width}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={1}
                    strokeDashoffset={1 - drawn}
                  />
                )
              })}
              {key === 'dot' ? (
                <circle
                  cx="284"
                  cy="108"
                  r={8 * progressBetween(elapsed, 1260, 1340)}
                  fill="white"
                />
              ) : null}
              {progressBetween(elapsed, cueEnd(key), cueEnd(key) + 80) > 0 ? (
                <rect
                  width={LOGO_WIDTH}
                  height={LOGO_HEIGHT}
                  fill="white"
                  opacity={progressBetween(elapsed, cueEnd(key), cueEnd(key) + 80)}
                />
              ) : null}
            </mask>
          ))}
          <mask id={`${reactId}-vine`} maskUnits="userSpaceOnUse" x="0" y="0" width={LOGO_WIDTH} height={LOGO_HEIGHT}>
            <rect width={LOGO_WIDTH} height={LOGO_HEIGHT} fill="black" />
            {STROKE_CUES.filter((cue) => cue.group === 'cream' || cue.group === 'vine').map((cue) => {
              const drawn = progressBetween(elapsed, cue.start, cue.end)
              return (
                <path
                  key={cue.id}
                  d={cue.d}
                  pathLength={1}
                  fill="none"
                  stroke="white"
                  strokeWidth={cue.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={1}
                  strokeDashoffset={1 - drawn}
                />
              )
            })}
            {LOGO_LEAVES.map((leaf) => {
              const appear = progressBetween(elapsed, leafStart(leaf.cx), leafStart(leaf.cx) + 220)
              return <circle key={`${leaf.cx}-${leaf.cy}`} cx={leaf.cx} cy={leaf.cy} r={leaf.r * appear} fill="white" />
            })}
            <circle
              cx={LOGO_ROSEBUD.cx}
              cy={LOGO_ROSEBUD.cy}
              r={LOGO_ROSEBUD.r * budProgress * budScale}
              fill="white"
            />
            {vineProgress >= 1 ? <rect width={LOGO_WIDTH} height={LOGO_HEIGHT} fill="white" opacity={progressBetween(elapsed, LOGO_VINE_END_MS, LOGO_VINE_END_MS + 120)} /> : null}
          </mask>
          <filter id={`${reactId}-pen`} x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="1.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {LETTER_KEYS.map((key) => (
          <image
            key={key}
            href={layers[key]}
            width={LOGO_WIDTH}
            height={LOGO_HEIGHT}
            mask={`url(#${reactId}-${key})`}
            opacity={1 - settle}
          />
        ))}
        <image
          href={layers.vine}
          width={LOGO_WIDTH}
          height={LOGO_HEIGHT}
          mask={`url(#${reactId}-vine)`}
          opacity={1 - settle}
        />
        {budProgress > 0 && budProgress < 1 ? (
          <g className="lr-rose-aura" opacity={0.55 * (1 - budProgress)}>
            <circle cx={LOGO_ROSEBUD.cx} cy={LOGO_ROSEBUD.cy} r={18 + 22 * budProgress} fill="#F4B2A1" opacity="0.28" />
            {[0, 60, 120, 180, 240, 300].map((angle) => {
              const rad = (angle * Math.PI) / 180
              const dist = 16 + 20 * budProgress
              return (
                <circle
                  key={angle}
                  cx={LOGO_ROSEBUD.cx + Math.cos(rad) * dist}
                  cy={LOGO_ROSEBUD.cy + Math.sin(rad) * dist}
                  r="1.8"
                  fill="#F4B2A1"
                />
              )
            })}
          </g>
        ) : null}
        {pen.visible ? (
          <circle cx={pen.x} cy={pen.y} r="3.2" fill="#FFFFFF" filter={`url(#${reactId}-pen)`} opacity="0.95" />
        ) : null}
        <image
          href={LOGO_WORDMARK_SRC}
          width={LOGO_WIDTH}
          height={LOGO_HEIGHT}
          opacity={settle}
        />
      </svg>
    </button>
  )
}

function cueEnd(key: LetterKey) {
  if (key === 'dot') return 1340
  const ends = STROKE_CUES.filter((cue) => cue.group === key).map((cue) => cue.end)
  return Math.max(...ends)
}

function leafStart(cx: number) {
  const vineStartX = 238
  const vineEndX = 755
  const t = Math.min(1, Math.max(0, (cx - vineStartX) / (vineEndX - vineStartX)))
  return 1680 + t * (LOGO_VINE_END_MS - 1680) - 40
}
