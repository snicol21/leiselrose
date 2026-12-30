'use client'

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { prefersReducedMotion, readSessionFlag, writeSessionFlag } from '@/lib/rose-draw'
import './rose-draw.css'

export type RoseDrawPhase = 'idle' | 'playing' | 'complete' | 'static'

const ROSE_DRAW_ROOT_MARGIN = '0px 0px -18% 0px'
const ROSE_DRAW_THRESHOLD = 0.4

export function RoseStroke({
  d,
  width = 1.4,
  delay = 0,
  duration = 700,
  className = '',
}: {
  d: string
  width?: number
  delay?: number
  duration?: number
  className?: string
}) {
  return (
    <path
      className={`rose-draw-path${className ? ` ${className}` : ''}`}
      d={d}
      pathLength={1}
      fill="none"
      stroke="#F4B2A1"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={
        {
          '--draw-delay': `${delay}ms`,
          '--draw-duration': `${duration}ms`,
        } as CSSProperties
      }
    />
  )
}

export function useRoseDrawOnView(options?: {
  play?: boolean
  sessionKey?: string
  threshold?: number
  rootMargin?: string
}): { ref: RefObject<HTMLDivElement | null>; phase: RoseDrawPhase } {
  const ref = useRef<HTMLDivElement | null>(null)
  const [phase, setPhase] = useState<RoseDrawPhase>('idle')
  const play = options?.play ?? true
  const sessionKey = options?.sessionKey
  const threshold = options?.threshold ?? ROSE_DRAW_THRESHOLD
  const rootMargin = options?.rootMargin ?? ROSE_DRAW_ROOT_MARGIN

  useEffect(() => {
    let cancelled = false
    let observer: IntersectionObserver | null = null
    const frame = window.requestAnimationFrame(() => {
      if (cancelled) return
      const reduced = prefersReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)'))
      if (reduced || !play) {
        setPhase(reduced ? 'static' : 'complete')
        return
      }
      if (sessionKey && readSessionFlag(sessionKey, window.sessionStorage)) {
        setPhase('complete')
        return
      }

      const node = ref.current
      const start = () => {
        setPhase('playing')
        if (sessionKey) writeSessionFlag(sessionKey, window.sessionStorage)
      }

      if (!node || typeof IntersectionObserver === 'undefined') {
        start()
        return
      }

      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= threshold)) {
            start()
            observer?.disconnect()
          }
        },
        { threshold, rootMargin },
      )
      observer.observe(node)
    })
    return () => {
      cancelled = true
      window.cancelAnimationFrame(frame)
      observer?.disconnect()
    }
  }, [play, rootMargin, sessionKey, threshold])

  useEffect(() => {
    if (phase !== 'playing') return
    const timeout = window.setTimeout(() => setPhase('complete'), 2800)
    return () => window.clearTimeout(timeout)
  }, [phase])

  return { ref, phase }
}

export function roseDrawClass(phase: RoseDrawPhase, extra = '') {
  const state =
    phase === 'playing' ? ' is-playing' : phase === 'complete' ? ' is-complete' : phase === 'static' ? ' is-static' : ''
  return `rose-draw${state}${extra ? ` ${extra}` : ''}`
}

export function RoseDrawSvg({
  viewBox,
  width,
  height,
  className,
  phase,
  children,
}: {
  viewBox: string
  width: number | string
  height: number | string
  className?: string
  phase: RoseDrawPhase
  children: ReactNode
}) {
  return (
    <svg
      className={roseDrawClass(phase, className)}
      viewBox={viewBox}
      width={width}
      height={height}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}
