'use client'

import { useLayoutEffect, useRef, type CSSProperties } from 'react'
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
}: {
  src?: string
  poster?: string
  className?: string
  ariaLabel?: string
  style?: CSSProperties
  autoPlay: boolean
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useLayoutEffect(() => {
    const video = videoRef.current
    if (!video) return

    muteInline(video)

    if (!autoPlay || prefersReducedMotion()) {
      video.pause()
      return
    }

    const playMuted = () => {
      muteInline(video)
      void video.play().catch(() => {})
    }

    if (typeof IntersectionObserver === 'undefined') {
      playMuted()
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) playMuted()
        else video.pause()
      },
      { rootMargin: '200px' },
    )
    observer.observe(video)
    return () => observer.disconnect()
  }, [autoPlay, src])

  return (
    <video
      ref={(node) => {
        videoRef.current = node
        if (node) muteInline(node)
      }}
      className={className}
      src={src}
      poster={poster}
      muted
      loop={autoPlay}
      playsInline
      autoPlay={autoPlay}
      preload="metadata"
      aria-label={ariaLabel}
      draggable={false}
      style={style}
    />
  )
}
