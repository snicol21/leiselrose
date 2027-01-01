'use client'

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { BlurUpFrame } from './BlurUpMedia'
import {
  CLIP_PAUSE_ROOT_MARGIN,
  CLIP_PLAY_ROOT_MARGIN,
  clipPreloadRootMargin,
  CLIP_STRICT_ROOT_MARGIN,
  afterPageIdle,
  enqueueClipDownload,
  isInIdlePreloadRange,
  prefersConstrainedMediaNetwork,
  releaseClipDownload,
  startClipDownloadNow,
} from '@/lib/clip-preload'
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
  eagerPoster = false,
  fetchPriority,
  posterSrc,
  posterDesktopSrc,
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
  eagerPoster?: boolean
  fetchPriority?: 'high' | 'low' | 'auto'
  posterSrc?: string
  posterDesktopSrc?: string
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const visibleRef = useRef(false)
  const downloadHeldRef = useRef(false)
  const [readySrc, setReadySrc] = useState<string | null>(null)
  const [activeSrc, setActiveSrc] = useState<string | undefined>(undefined)
  const [preload, setPreload] = useState<'none' | 'metadata' | 'auto'>('none')
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const [clipPlaying, setClipPlaying] = useState(false)
  const [seenSrc, setSeenSrc] = useState(src)
  if (src !== seenSrc) {
    setSeenSrc(src)
    setFailedSrc(null)
    setClipPlaying(false)
  }
  const playbackSrc = failedSrc && fallbackSrc ? fallbackSrc : src
  const resolvedSrc = autoPlay ? activeSrc : playbackSrc
  const visiblePoster = posterSrc || poster
  const ready = Boolean((eagerPoster && visiblePoster) || (playbackSrc && readySrc === playbackSrc))
  const resolvedPreload = autoPlay ? (resolvedSrc ? preload : 'none') : 'metadata'

  useLayoutEffect(() => {
    const video = videoRef.current
    if (!video) return

    muteInline(video)
    if (playbackSrc && video.readyState >= 2) setReadySrc(playbackSrc)

    const releaseHeldDownload = () => {
      if (!downloadHeldRef.current) return
      downloadHeldRef.current = false
      releaseClipDownload()
    }

    const markReady = () => {
      if (playbackSrc) setReadySrc(playbackSrc)
      releaseHeldDownload()
      if (autoPlay && visibleRef.current && !prefersReducedMotion() && video.getAttribute('src')) {
        muteInline(video)
        void video.play().catch(() => {})
      }
    }
    const markPlaying = () => {
      setClipPlaying(true)
    }
    const markPaused = () => {
      if (!video.ended) setClipPlaying(false)
    }
    video.addEventListener('loadeddata', markReady)
    video.addEventListener('canplay', markReady)
    video.addEventListener('playing', markPlaying)
    video.addEventListener('pause', markPaused)
    const useFallback = () => {
      releaseHeldDownload()
      if (!fallbackSrc || !src || fallbackSrc === src) return
      setFailedSrc(src)
      if (autoPlay) setActiveSrc(fallbackSrc)
      video.setAttribute('src', fallbackSrc)
      muteInline(video)
      if (autoPlay && visibleRef.current && !prefersReducedMotion()) {
        void video.play().catch(() => {})
      }
    }
    video.addEventListener('error', useFallback)

    if (!autoPlay || prefersReducedMotion()) {
      video.pause()
      return () => {
        video.removeEventListener('loadeddata', markReady)
        video.removeEventListener('canplay', markReady)
        video.removeEventListener('playing', markPlaying)
        video.removeEventListener('pause', markPaused)
        video.removeEventListener('error', useFallback)
        releaseHeldDownload()
      }
    }

    const constrained = prefersConstrainedMediaNetwork()
    let cancelIdle = () => {}
    let cancelQueued = () => {}
    let queued = false
    let downloading = false

    const startDownload = (mode: 'auto' | 'metadata') => {
      if (!playbackSrc || downloading) return
      downloading = true
      if (!constrained) downloadHeldRef.current = true
      if (video.getAttribute('src') !== playbackSrc) video.setAttribute('src', playbackSrc)
      video.preload = mode
      setActiveSrc(playbackSrc)
      setPreload(mode)
      if (video.readyState >= 2) markReady()
    }

    const beginDownload = (mode: 'auto' | 'metadata', immediate = false) => {
      if (!playbackSrc || downloading) return
      if (constrained || immediate) {
        cancelQueued()
        queued = false
        if (constrained) startDownload(mode)
        else startClipDownloadNow(() => startDownload(mode))
        return
      }
      if (queued) return
      queued = true
      cancelQueued = enqueueClipDownload(() => startDownload(mode))
    }

    const playMuted = () => {
      visibleRef.current = true
      muteInline(video)
      beginDownload(constrained ? 'metadata' : 'auto', true)
      void video.play().catch(() => {})
    }

    const pauseClip = () => {
      visibleRef.current = false
      video.pause()
    }

    if (typeof IntersectionObserver === 'undefined') {
      playMuted()
      return () => {
        video.removeEventListener('loadeddata', markReady)
        video.removeEventListener('canplay', markReady)
        video.removeEventListener('error', useFallback)
        releaseHeldDownload()
      }
    }

    const observers: IntersectionObserver[] = []

    if (constrained) {
      const strictObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) playMuted()
          else pauseClip()
        },
        { rootMargin: CLIP_STRICT_ROOT_MARGIN },
      )
      strictObserver.observe(video)
      observers.push(strictObserver)
    } else {
      const preloadObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) beginDownload('auto')
        },
        { rootMargin: clipPreloadRootMargin() },
      )
      const playObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) playMuted()
        },
        { rootMargin: CLIP_PLAY_ROOT_MARGIN },
      )
      const pauseObserver = new IntersectionObserver(
        (entries) => {
          if (entries.every((entry) => !entry.isIntersecting)) pauseClip()
        },
        { rootMargin: CLIP_PAUSE_ROOT_MARGIN },
      )
      preloadObserver.observe(video)
      playObserver.observe(video)
      pauseObserver.observe(video)
      observers.push(preloadObserver, playObserver, pauseObserver)

      cancelIdle = afterPageIdle(() => {
        if (isInIdlePreloadRange(video)) beginDownload('auto')
      })
    }

    return () => {
      cancelIdle()
      cancelQueued()
      for (const observer of observers) observer.disconnect()
      video.removeEventListener('loadeddata', markReady)
      video.removeEventListener('canplay', markReady)
      video.removeEventListener('playing', markPlaying)
      video.removeEventListener('pause', markPaused)
      video.removeEventListener('error', useFallback)
      releaseHeldDownload()
    }
  }, [autoPlay, fallbackSrc, playbackSrc, src])

  return (
    <BlurUpFrame
      compactBadge={compactBadge}
      ready={ready}
      blurDataURL={blurDataURL}
      dominantColor={dominantColor}
      poster={eagerPoster ? undefined : poster}
      framingStyle={style}
      badge={badge}
    >
      {eagerPoster && visiblePoster ? (
        <picture>
          {posterDesktopSrc && posterDesktopSrc !== visiblePoster ? (
            <source media="(min-width: 760px)" srcSet={posterDesktopSrc} />
          ) : null}
          <img
            className={`${className ?? ''}${clipPlaying ? ' is-covered' : ''}`.trim()}
            src={visiblePoster}
            alt=""
            loading="eager"
            decoding="sync"
            fetchPriority={fetchPriority || 'high'}
            draggable={false}
            style={style}
          />
        </picture>
      ) : null}
      <video
        ref={(node) => {
          videoRef.current = node
          if (node) muteInline(node)
        }}
        className={className}
        src={resolvedSrc}
        poster={eagerPoster ? undefined : poster}
        muted
        loop={autoPlay}
        playsInline
        autoPlay={autoPlay}
        preload={resolvedPreload}
        aria-label={ariaLabel}
        draggable={false}
        style={style}
      />
    </BlurUpFrame>
  )
}
