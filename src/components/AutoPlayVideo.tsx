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
import {
  mediaAlreadyReady,
  mediaFrame,
  rememberReadyMedia,
  rememberVideoFrame,
  rememberVisibleVideoFrames,
} from '@/lib/media-ready-cache'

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
  const posterRef = useRef<HTMLImageElement | null>(null)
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
  const heldFrame = mediaFrame(playbackSrc, visiblePoster, poster, posterSrc)
  const ready = Boolean(
    heldFrame ||
      mediaAlreadyReady(visiblePoster) ||
      mediaAlreadyReady(poster) ||
      mediaAlreadyReady(posterSrc) ||
      (eagerPoster && visiblePoster) ||
      (playbackSrc && readySrc === playbackSrc),
  )
  const resolvedPreload = autoPlay ? (resolvedSrc ? preload : 'none') : 'metadata'

  useLayoutEffect(() => {
    const posterImage = posterRef.current
    if (visiblePoster && posterImage?.complete && posterImage.naturalWidth > 0) {
      rememberReadyMedia(visiblePoster, posterImage)
      rememberReadyMedia(posterImage.currentSrc, posterImage)
    }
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
      holdFrame()
      releaseHeldDownload()
      if (autoPlay && visibleRef.current && !prefersReducedMotion() && video.getAttribute('src')) {
        muteInline(video)
        void video.play().catch(() => {})
      }
    }
    const holdFrame = () => {
      rememberVideoFrame([playbackSrc, visiblePoster, poster, video.currentSrc], video)
    }
    const markPlaying = () => {
      if (video.videoWidth > 0) {
        holdFrame()
        setClipPlaying(true)
      }
    }
    const markPaused = () => {
      if (!video.ended) setClipPlaying(false)
    }
    video.addEventListener('loadeddata', markReady)
    video.addEventListener('canplay', markReady)
    video.addEventListener('playing', markPlaying)
    video.addEventListener('pause', markPaused)
    video.addEventListener('seeked', holdFrame)
    const holdVisibleFrames = () => rememberVisibleVideoFrames()
    document.addEventListener('pointerdown', holdVisibleFrames, true)
    document.addEventListener('click', holdVisibleFrames, true)
    window.addEventListener('popstate', holdVisibleFrames, true)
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
        holdFrame()
        video.removeEventListener('loadeddata', markReady)
        video.removeEventListener('canplay', markReady)
        video.removeEventListener('playing', markPlaying)
        video.removeEventListener('pause', markPaused)
        video.removeEventListener('seeked', holdFrame)
        video.removeEventListener('error', useFallback)
        document.removeEventListener('pointerdown', holdVisibleFrames, true)
        document.removeEventListener('click', holdVisibleFrames, true)
        window.removeEventListener('popstate', holdVisibleFrames, true)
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
        holdFrame()
        video.removeEventListener('loadeddata', markReady)
        video.removeEventListener('canplay', markReady)
        video.removeEventListener('playing', markPlaying)
        video.removeEventListener('pause', markPaused)
        video.removeEventListener('seeked', holdFrame)
        video.removeEventListener('error', useFallback)
        document.removeEventListener('pointerdown', holdVisibleFrames, true)
        document.removeEventListener('click', holdVisibleFrames, true)
        window.removeEventListener('popstate', holdVisibleFrames, true)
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
      holdFrame()
      cancelIdle()
      cancelQueued()
      for (const observer of observers) observer.disconnect()
      video.removeEventListener('loadeddata', markReady)
      video.removeEventListener('canplay', markReady)
      video.removeEventListener('playing', markPlaying)
      video.removeEventListener('pause', markPaused)
      video.removeEventListener('seeked', holdFrame)
      video.removeEventListener('error', useFallback)
      document.removeEventListener('pointerdown', holdVisibleFrames, true)
      document.removeEventListener('click', holdVisibleFrames, true)
      window.removeEventListener('popstate', holdVisibleFrames, true)
      releaseHeldDownload()
    }
  }, [autoPlay, fallbackSrc, playbackSrc, poster, posterSrc, src, visiblePoster])

  return (
    <BlurUpFrame
      className={heldFrame ? 'has-held-frame' : undefined}
      compactBadge={compactBadge}
      ready={ready}
      instant={ready}
      blurDataURL={blurDataURL}
      dominantColor={dominantColor}
      poster={eagerPoster ? undefined : poster}
      holdSrc={playbackSrc || visiblePoster || undefined}
      framingStyle={style}
      badge={badge}
    >
      {eagerPoster && visiblePoster ? (
        <picture>
          {posterDesktopSrc && posterDesktopSrc !== visiblePoster ? (
            <source media="(min-width: 760px)" srcSet={posterDesktopSrc} />
          ) : null}
          <img
            ref={posterRef}
            className={`${className ?? ''}${clipPlaying ? ' is-covered' : ''}`.trim()}
            src={visiblePoster}
            alt=""
            loading="eager"
            decoding="sync"
            fetchPriority={fetchPriority || 'high'}
            draggable={false}
            style={style}
            onLoad={(event) => {
              rememberReadyMedia(visiblePoster, event.currentTarget)
              rememberReadyMedia(event.currentTarget.currentSrc, event.currentTarget)
            }}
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
