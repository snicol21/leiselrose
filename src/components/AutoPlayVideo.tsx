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
  fallbackSrc,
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
  fallbackSrc?: string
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
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const [seenSrc, setSeenSrc] = useState(src)
  if (src !== seenSrc) {
    setSeenSrc(src)
    setFailedSrc(null)
  }
  const playbackSrc = failedSrc && fallbackSrc ? fallbackSrc : src
  const resolvedSrc = autoPlay ? activeSrc : playbackSrc
  const ready = Boolean(playbackSrc && readySrc === playbackSrc)

  useLayoutEffect(() => {
    const video = videoRef.current
    if (!video) return

    muteInline(video)
    if (playbackSrc && video.readyState >= 2) setReadySrc(playbackSrc)

    const markReady = () => {
      if (playbackSrc) setReadySrc(playbackSrc)
      if (autoPlay && visibleRef.current && !prefersReducedMotion() && video.getAttribute('src')) {
        muteInline(video)
        void video.play().catch(() => {})
      }
    }
    const useFallback = () => {
      if (!fallbackSrc || !src || fallbackSrc === src) return
      setFailedSrc(src)
      if (autoPlay) setActiveSrc(fallbackSrc)
      video.setAttribute('src', fallbackSrc)
      muteInline(video)
      if (autoPlay && visibleRef.current && !prefersReducedMotion()) {
        void video.play().catch(() => {})
      }
    }
    video.addEventListener('loadeddata', markReady)
    video.addEventListener('canplay', markReady)
    video.addEventListener('error', useFallback)

    if (!autoPlay || prefersReducedMotion()) {
      video.pause()
      return () => {
        video.removeEventListener('loadeddata', markReady)
        video.removeEventListener('canplay', markReady)
        video.removeEventListener('error', useFallback)
      }
    }

    const playMuted = () => {
      visibleRef.current = true
      muteInline(video)
      if (playbackSrc) {
        if (video.getAttribute('src') !== playbackSrc) video.setAttribute('src', playbackSrc)
        setActiveSrc(playbackSrc)
      }
      void video.play().catch(() => {})
    }

    if (typeof IntersectionObserver === 'undefined') {
      playMuted()
      return () => {
        video.removeEventListener('loadeddata', markReady)
        video.removeEventListener('canplay', markReady)
        video.removeEventListener('error', useFallback)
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
      video.removeEventListener('error', useFallback)
    }
  }, [autoPlay, fallbackSrc, playbackSrc, src])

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
