'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  LOGO_ANIMATION_MS,
  LOGO_SESSION_KEY,
  LOGO_SETTLE_MS,
  calligraphyPhaseAt,
  shouldPlayCalligraphy,
} from '@/lib/logo-calligraphy'
import { loadLogoArtwork } from '@/lib/logo-layers'
import {
  createPaintSurfaces,
  paintLogoFrame,
  prepareLogoPaint,
  releaseLogoPaint,
  type LogoPaintAssets,
} from '@/lib/logo-paint'
import { LOGO_HEIGHT, LOGO_WIDTH, LOGO_WORDMARK_SRC } from './logoWritePaths'

let playDecision: boolean | null = null

declare global {
  interface Window {
    __lrLogoFallbackTimer?: number
  }
}

// Runs as soon as this client module loads. Cancels the head script's long
// safety timer so the static wordmark can never appear before the write-on.
function markLogoScriptLoaded() {
  if (typeof window === 'undefined') return
  try {
    const root = document.documentElement
    root.setAttribute('data-logo-script', '1')
    if (window.__lrLogoFallbackTimer) {
      window.clearTimeout(window.__lrLogoFallbackTimer)
      window.__lrLogoFallbackTimer = undefined
    }
    root.removeAttribute('data-logo-fallback')
  } catch {
    // Ignore storage or DOM access failures.
  }
}

markLogoScriptLoaded()

function decidePlay() {
  if (playDecision !== null) return playDecision
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const seen = sessionStorage.getItem(LOGO_SESSION_KEY) === '1'
  playDecision = shouldPlayCalligraphy({ reducedMotion: reduced, seenInSession: seen })
  if (playDecision) sessionStorage.setItem(LOGO_SESSION_KEY, '1')
  return playDecision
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

function sizeCanvas(canvas: HTMLCanvasElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(LOGO_WIDTH * dpr)
  canvas.height = Math.round(LOGO_HEIGHT * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return ctx
}

// Paint each animation frame on an offscreen canvas and copy it to the visible
// canvas once. Drawing the layers straight onto the on-page canvas made every
// layer flush to the page, which was the main main-thread cost on phones.
// The offscreen canvas uses the same size and transform, so pixels match.
function createFramePainter(canvas: HTMLCanvasElement) {
  const visible = sizeCanvas(canvas)
  if (!visible) return null
  const buffer = document.createElement('canvas')
  buffer.width = canvas.width
  buffer.height = canvas.height
  const ctx = buffer.getContext('2d')
  if (!ctx) {
    return {
      ctx: visible,
      present: () => {},
    }
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return {
    ctx,
    present: () => {
      visible.save()
      visible.setTransform(1, 0, 0, 1, 0, 0)
      visible.clearRect(0, 0, canvas.width, canvas.height)
      visible.drawImage(buffer, 0, 0)
      visible.restore()
    },
  }
}

export function BloomLogo() {
  const shouldPlay = useSyncExternalStore(
    () => () => {},
    decidePlay,
    () => false,
  )
  const [mode, setMode] = useState<'pending' | 'static' | 'animate' | 'settled'>('pending')
  const [ready, setReady] = useState(false)
  const [runId, setRunId] = useState(0)
  const [forcePlay, setForcePlay] = useState(false)
  const play = shouldPlay || forcePlay
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const assetsRef = useRef<LogoPaintAssets | null>(null)
  const modeRef = useRef(mode)
  const elapsedRef = useRef(0)

  const startAnimation = useCallback(() => {
    elapsedRef.current = 0
    modeRef.current = 'animate'
    setRunId((value) => value + 1)
    setMode('animate')
  }, [])

  useLayoutEffect(() => {
    // Read the live client decision. Hydration still reports the server snapshot
    // as false, and clearing data-logo-play here would flash the static wordmark.
    if (!decidePlay()) {
      document.documentElement.removeAttribute('data-logo-play')
      return
    }
    document.documentElement.setAttribute('data-logo-play', '1')
  }, [])

  useEffect(() => {
    if (!decidePlay()) {
      document.documentElement.removeAttribute('data-logo-play')
      return
    }
    document.documentElement.setAttribute('data-logo-play', '1')
    let cancelled = false
    loadLogoArtwork()
      .then(({ layers, master }) => {
        if (cancelled) return
        assetsRef.current = prepareLogoPaint(layers, master)
        setReady(true)
        startAnimation()
      })
      .catch(() => {
        if (!cancelled) {
          document.documentElement.removeAttribute('data-logo-play')
          modeRef.current = 'static'
          setMode('static')
        }
      })
    return () => {
      cancelled = true
    }
  }, [startAnimation])

  useEffect(() => {
    return () => {
      releaseLogoPaint(assetsRef.current)
      assetsRef.current = null
    }
  }, [])

  useEffect(() => {
    if (mode === 'settled') {
      const canvas = canvasRef.current
      const assets = assetsRef.current
      if (!canvas || !assets) return
      const painter = createFramePainter(canvas)
      if (!painter) return
      painter.ctx.clearRect(0, 0, LOGO_WIDTH, LOGO_HEIGHT)
      painter.ctx.drawImage(assets.master, 0, 0, LOGO_WIDTH, LOGO_HEIGHT)
      painter.present()
      return
    }
    if (mode !== 'animate') return
    const canvas = canvasRef.current
    const button = buttonRef.current
    const assets = assetsRef.current
    if (!canvas || !assets) return
    const painter = createFramePainter(canvas)
    if (!painter) return
    const ctx = painter.ctx
    const surfaces = createPaintSurfaces()

    paintLogoFrame(ctx, assets, surfaces, 0)
    painter.present()
    const startedAt = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const elapsed = now - startedAt
      elapsedRef.current = elapsed
      paintLogoFrame(ctx, assets, surfaces, elapsed)
      painter.present()
      if (button) button.dataset.logoPhase = calligraphyPhaseAt(elapsed)
      if (elapsed < LOGO_ANIMATION_MS) frame = requestAnimationFrame(tick)
      else {
        paintLogoFrame(ctx, assets, surfaces, LOGO_ANIMATION_MS)
        painter.present()
        document.documentElement.removeAttribute('data-logo-play')
        modeRef.current = 'settled'
        setMode('settled')
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [mode, runId])

  const replay = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (modeRef.current === 'animate' && elapsedRef.current < LOGO_SETTLE_MS) return
    setForcePlay(true)
    document.documentElement.setAttribute('data-logo-play', '1')
    if (!assetsRef.current) {
      loadLogoArtwork()
        .then(({ layers, master }) => {
          assetsRef.current = prepareLogoPaint(layers, master)
          setReady(true)
          startAnimation()
        })
        .catch(() => {
          document.documentElement.removeAttribute('data-logo-play')
          modeRef.current = 'static'
          setMode('static')
        })
      return
    }
    startAnimation()
  }

  const showCanvas = play && ready && (mode === 'animate' || mode === 'settled')
  const writing = showCanvas && mode === 'animate'
  const settled = showCanvas && mode === 'settled'

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`lr-logo lr-logo-hero lr-logo-replay${writing ? ' is-writing' : ''}${settled ? ' is-settled' : ''}${play && mode === 'pending' ? ' is-pending' : ''}`}
      onClick={replay}
      aria-label="Leisel Rose"
      data-logo-phase={writing ? 'write' : settled ? 'settled' : undefined}
    >
      <StaticWordmark />
      {showCanvas ? (
        <canvas
          ref={canvasRef}
          className="lr-logo-stage"
          width={LOGO_WIDTH}
          height={LOGO_HEIGHT}
          aria-hidden="true"
        />
      ) : null}
    </button>
  )
}
