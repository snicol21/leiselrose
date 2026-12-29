'use client'

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { BlurUpFrame } from './BlurUpMedia'
import { prefersReducedMotion } from '@/lib/surface-transition'

function muteInline(video: HTMLVideoElement) {
  video.defaultMuted = true
  video.muted = true
  video.playsInline = true
}

export function AutoPlayVideo({
  src,
  poster,
  className,
  ariaLabel,
  style,
  autoPlay,
  compactBadge = false,
  blurDataURL,
  dominantColor,
  badge,
}: {
  src?: string
  poster?: string
  className?: string
  ariaLabel?: string
  style?: CSSProperties
  autoPlay: boolean
  compactBadge?: boolean
  blurDataURL?: string | null
  dominantColor?: string | null
  badge?: ReactNode
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const visibleRef = useRef(false)
  const [readySrc, setReadySrc] = useState<string | null>(null)
  const [activeSrc, setActiveSrc] = useState<string | undefined>(undefined)
  const resolvedSrc = autoPlay ? activeSrc : src
  const ready = Boolean(src && readySrc === src)

  useLayoutEffect(() => {
    const video = videoRef.current
    if (!video) return

    muteInline(video)
    if (src && video.readyState >= 2) setReadySrc(src)

    const markReady = () => {
      if (src) setReadySrc(src)
      if (autoPlay && visibleRef.current && !prefersReducedMotion() && video.getAttribute('src')) {
        muteInline(video)
        void video.play().catch(() => {})
      }
    }
    video.addEventListener('loadeddata', markReady)
    video.addEventListener('canplay', markReady)

    if (!autoPlay || prefersReducedMotion()) {
      video.pause()
      return () => {
        video.removeEventListener('loadeddata', markReady)
        video.removeEventListener('canplay', markReady)
      }
    }

    const playMuted = () => {
      visibleRef.current = true
      muteInline(video)
      if (src) {
        if (video.getAttribute('src') !== src) video.setAttribute('src', src)
        setActiveSrc(src)
      }
      void video.play().catch(() => {})
    }

    if (typeof IntersectionObserver === 'undefined') {
      playMuted()
      return () => {
        video.removeEventListener('loadeddata', markReady)
        video.removeEventListener('canplay', markReady)
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) playMuted()
        else {
          visibleRef.current = false
          video.pause()
        }
      },
      { rootMargin: '80px' },
    )
    observer.observe(video)
    return () => {
      observer.disconnect()
      video.removeEventListener('loadeddata', markReady)
      video.removeEventListener('canplay', markReady)
    }
  }, [autoPlay, src])

  return (
    <BlurUpFrame
      compactBadge={compactBadge}
      ready={ready}
      blurDataURL={blurDataURL}
      dominantColor={dominantColor}
      framingStyle={style}
      badge={badge}
    >
      <video
        ref={(node) => {
          videoRef.current = node
          if (node) muteInline(node)
        }}
        className={className}
        src={resolvedSrc}
        poster={poster}
        muted
        loop={autoPlay}
        playsInline
        autoPlay={autoPlay}
        preload={resolvedSrc ? 'metadata' : 'none'}
        aria-label={ariaLabel}
        draggable={false}
        style={style}
      />
    </BlurUpFrame>
  )
}
