'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  LOGO_ANIMATION_MS,
  LOGO_SESSION_KEY,
  LOGO_SETTLE_MS,
  calligraphyPhaseAt,
  shouldPlayCalligraphy,
} from '@/lib/logo-calligraphy'
import { LOGO_HEIGHT, LOGO_WIDTH, LOGO_WORDMARK_SRC } from './logoWritePaths'

const LOGO_WRITE_ON_SRC = '/brand/logo-write-on.avif'
const WRITE_ON_CROP = { x: 24, y: 20, width: 1612, height: 596 }
const WRITE_ON_WIDTH = 1650
const WRITE_ON_HEIGHT = 640
// Presentation time of each recorded frame, in microseconds. Repeated frames are stored once.
const FRAME_TIMESTAMPS_US = [0, 16000, 33000, 50000, 66000, 83000, 100000, 116000, 133000, 150000, 166000, 183000, 200000, 216000, 233000, 250000, 266000, 283000, 300000, 316000, 333000, 350000, 366000, 383000, 400000, 416000, 433000, 450000, 466000, 483000, 500000, 516000, 533000, 550000, 566000, 583000, 600000, 616000, 633000, 650000, 666000, 683000, 700000, 716000, 733000, 750000, 766000, 783000, 800000, 816000, 833000, 850000, 866000, 883000, 900000, 916000, 933000, 950000, 966000, 983000, 1000000, 1016000, 1033000, 1050000, 1066000, 1083000, 1100000, 1116000, 1133000, 1150000, 1166000, 1183000, 1200000, 1216000, 1233000, 1250000, 1266000, 1283000, 1300000, 1316000, 1333000, 1350000, 1366000, 1383000, 1400000, 1416000, 1433000, 1450000, 1466000, 1483000, 1500000, 1516000, 1533000, 1550000, 1566000, 1583000, 1600000, 1616000, 1633000, 1650000, 1666000, 1683000, 1700000, 1716000, 1733000, 1750000, 1766000, 1783000, 1800000, 1816000, 1833000, 1850000, 1866000, 1883000, 1900000, 1916000, 1933000, 1950000, 1966000, 1983000, 2000000, 2016000, 2033000, 2050000, 2066000, 2083000, 2100000, 2116000, 2133000, 2150000, 2166000, 2183000, 2200000, 2366000, 2383000, 2400000, 2416000, 2433000, 2450000, 2466000, 2483000, 2500000, 2516000, 2533000, 2550000, 2566000, 2583000, 2600000]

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
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  return ctx
}

function frameIndexAt(elapsedMs: number) {
  const us = elapsedMs * 1000
  let index = 0
  for (let i = 0; i < FRAME_TIMESTAMPS_US.length; i += 1) {
    if (FRAME_TIMESTAMPS_US[i] <= us + 600) index = i
    else break
  }
  return index
}

type WriteOnPlayer = {
  draw: (ctx: CanvasRenderingContext2D, index: number) => Promise<void>
  drawLive?: (ctx: CanvasRenderingContext2D, elapsed: number, settled?: boolean) => void
  close: () => void
}

async function createImageBitmapFromWordmark() {
  const image = new Image()
  image.decoding = 'async'
  image.src = LOGO_WORDMARK_SRC
  await image.decode()
  return createImageBitmap(image)
}

async function loadLivePlayer(): Promise<WriteOnPlayer> {
  const { loadLiveWriteOn } = await import('@/lib/logo-live-player')
  const live = await loadLiveWriteOn()
  return {
    draw: async (ctx, index) => {
      const settled = index === FRAME_TIMESTAMPS_US.length - 1
      live.drawLive(ctx, settled ? LOGO_ANIMATION_MS : FRAME_TIMESTAMPS_US[index] / 1000, settled)
    },
    drawLive: live.drawLive,
    close: live.close,
  }
}

async function loadWriteOn(): Promise<WriteOnPlayer> {
  if (typeof ImageDecoder !== 'function') return loadLivePlayer()
  try {
    if (
      typeof ImageDecoder.isTypeSupported === 'function' &&
      !(await ImageDecoder.isTypeSupported('image/avif'))
    ) {
      return loadLivePlayer()
    }
    return await loadRecordedWriteOn()
  } catch {
    // Keep the write-on if the recorded animation cannot load or decode.
    return loadLivePlayer()
  }
}

async function loadRecordedWriteOn(): Promise<WriteOnPlayer> {
  // The final frame is drawn from the original wordmark, which is lossless.
  const masterPromise = createImageBitmapFromWordmark()
  // Avoid an unhandled rejection if the animation itself fails to load.
  void masterPromise.catch(() => undefined)
  const response = await fetch(LOGO_WRITE_ON_SRC)
  if (!response.ok) throw new Error('Write-on animation failed to load')
  const data = await response.arrayBuffer()
  const decoder = new ImageDecoder({ data, type: 'image/avif' })
  await decoder.tracks.ready
  const cache = new Map<number, VideoFrame>()
  let chain = Promise.resolve()
  const decode = (index: number) => {
    const run = chain.then(async () => {
      const hit = cache.get(index)
      if (hit) return hit
      const result = await decoder.decode({ frameIndex: index })
      cache.set(index, result.image)
      if (cache.size > 3) {
        const oldest = cache.keys().next().value
        if (oldest !== undefined && oldest !== index) {
          cache.get(oldest)?.close()
          cache.delete(oldest)
        }
      }
      return result.image
    })
    chain = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }
  const paint = async (ctx: CanvasRenderingContext2D, index: number) => {
    if (index === FRAME_TIMESTAMPS_US.length - 1) {
      const master = await masterPromise
      const buffer = document.createElement('canvas')
      buffer.width = ctx.canvas.width
      buffer.height = ctx.canvas.height
      const bufferCtx = buffer.getContext('2d')
      const target = bufferCtx || ctx
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      target.save()
      target.setTransform(1, 0, 0, 1, 0, 0)
      target.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
      target.setTransform(dpr, 0, 0, dpr, 0, 0)
      target.drawImage(master, 0, 0, LOGO_WIDTH, LOGO_HEIGHT)
      target.restore()
      if (bufferCtx) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
        ctx.drawImage(buffer, 0, 0)
      }
      return
    }
    const frame = await decode(index)
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    const sx = ctx.canvas.width / WRITE_ON_WIDTH
    const sy = ctx.canvas.height / WRITE_ON_HEIGHT
    ctx.drawImage(
      frame,
      WRITE_ON_CROP.x * sx,
      WRITE_ON_CROP.y * sy,
      WRITE_ON_CROP.width * sx,
      WRITE_ON_CROP.height * sy,
    )
  }

  let drawChain = Promise.resolve()
  try {
    await decode(0)
  } catch (error) {
    decoder.close()
    throw error
  }
  return {
    draw: (ctx, index) => {
      const run = drawChain.then(() => paint(ctx, index))
      drawChain = run.catch(() => undefined)
      return run
    },
    close: () => {
      void masterPromise.then(
        (master) => master.close(),
        () => undefined,
      )
      for (const frame of cache.values()) frame.close()
      cache.clear()
      decoder.close()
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
  const playerRef = useRef<WriteOnPlayer | null>(null)
  const modeRef = useRef(mode)
  const elapsedRef = useRef(0)

  const startAnimation = useCallback(() => {
    elapsedRef.current = 0
    modeRef.current = 'animate'
    setRunId((value) => value + 1)
    setMode('animate')
  }, [])

  const failToStatic = useCallback(() => {
    document.documentElement.removeAttribute('data-logo-play')
    modeRef.current = 'static'
    setMode('static')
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
    loadWriteOn()
      .then((player) => {
        if (cancelled) {
          player.close()
          return
        }
        playerRef.current = player
        setReady(true)
        startAnimation()
      })
      .catch(() => {
        if (!cancelled) failToStatic()
      })
    return () => {
      cancelled = true
    }
  }, [failToStatic, startAnimation])

  useEffect(() => {
    return () => {
      playerRef.current?.close()
      playerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (mode === 'settled') {
      const canvas = canvasRef.current
      const player = playerRef.current
      if (!canvas || !player) return
      const ctx = sizeCanvas(canvas)
      if (!ctx) return
      void player.draw(ctx, FRAME_TIMESTAMPS_US.length - 1)
      return
    }
    if (mode !== 'animate') return
    const canvas = canvasRef.current
    const button = buttonRef.current
    const player = playerRef.current
    if (!canvas || !player) return
    const ctx = sizeCanvas(canvas)
    if (!ctx) return

    let cancelled = false
    let frame = 0
    let drawing = false
    let startedAt = 0
    let shown = -1

    const settle = () => {
      if (cancelled) return
      document.documentElement.removeAttribute('data-logo-play')
      modeRef.current = 'settled'
      setMode('settled')
    }

    // Preserve the write-on if recorded frame decoding fails during playback.
    const switchToLive = async () => {
      const current = playerRef.current
      const live = await loadLivePlayer()
      if (cancelled) {
        live.close()
        return null
      }
      playerRef.current = live
      current?.close()
      return live
    }

    const finish = () => {
      const current = playerRef.current || player
      void current.draw(ctx, FRAME_TIMESTAMPS_US.length - 1).then(settle).catch(() => {
        if (cancelled) return
        void switchToLive().then(async (live) => {
          if (!live) return
          await live.draw(ctx, FRAME_TIMESTAMPS_US.length - 1)
          settle()
        }).catch(() => {
          if (!cancelled) failToStatic()
        })
      })
    }

    const tick = (now: number) => {
      if (cancelled) return
      const elapsed = now - startedAt
      elapsedRef.current = elapsed
      if (button) button.dataset.logoPhase = calligraphyPhaseAt(elapsed)
      if (elapsed >= LOGO_ANIMATION_MS) {
        finish()
        return
      }
      const current = playerRef.current || player
      if (current.drawLive) {
        try {
          current.drawLive(ctx, elapsed)
        } catch {
          failToStatic()
          return
        }
      } else {
        const index = frameIndexAt(elapsed)
        if (!drawing && index !== shown) {
          drawing = true
          void current.draw(ctx, index).then(() => {
            shown = index
            drawing = false
          }).catch(() => {
            if (cancelled) return
            void switchToLive().then(() => {
              drawing = false
            }).catch(() => {
              drawing = false
              if (!cancelled) failToStatic()
            })
          })
        }
      }
      frame = requestAnimationFrame(tick)
    }

    void player.draw(ctx, 0).then(() => {
      if (cancelled) return
      shown = 0
      startedAt = performance.now()
      frame = requestAnimationFrame(tick)
    }).catch(() => {
      if (!cancelled) failToStatic()
    })

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
    }
  }, [failToStatic, mode, runId])

  const replay = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (modeRef.current === 'animate' && elapsedRef.current < LOGO_SETTLE_MS) return
    setForcePlay(true)
    document.documentElement.setAttribute('data-logo-play', '1')
    if (!playerRef.current) {
      loadWriteOn()
        .then((player) => {
          playerRef.current = player
          setReady(true)
          startAnimation()
        })
        .catch(() => {
          failToStatic()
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
