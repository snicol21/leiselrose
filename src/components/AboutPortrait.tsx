'use client'

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  ABOUT_PORTRAIT_ALT,
  ABOUT_PORTRAIT_DRAW_MP4,
  ABOUT_PORTRAIT_DRAW_WEBM,
  ABOUT_PORTRAIT_SRC,
} from '@/lib/about-copy'
import { prefersReducedMotion } from '@/lib/surface-transition'

const PLAY_ATTR = 'data-about-portrait-play'

function muteInline(video: HTMLVideoElement) {
  video.defaultMuted = true
  video.muted = true
  video.playsInline = true
}

function setPlayAttr(on: boolean) {
  if (on) document.documentElement.setAttribute(PLAY_ATTR, '1')
  else document.documentElement.removeAttribute(PLAY_ATTR)
}

function shouldPlayPortrait() {
  return !prefersReducedMotion()
}

export function AboutPortrait() {
  const frameRef = useRef<HTMLDivElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const playedRef = useRef(false)
  const play = useSyncExternalStore(
    () => () => {},
    shouldPlayPortrait,
    () => false,
  )
  const [ended, setEnded] = useState(false)
  const showVideo = play && !ended
  const mountVideo = !ended

  useLayoutEffect(() => {
    setPlayAttr(showVideo)
    return () => setPlayAttr(false)
  }, [showVideo])

  useEffect(() => {
    if (!showVideo) return
    const video = videoRef.current
    const frame = frameRef.current
    if (!video || !frame) return

    muteInline(video)
    video.controls = false
    video.loop = false

    const finish = () => {
      video.pause()
      setPlayAttr(false)
      setEnded(true)
    }

    const playOnce = () => {
      if (playedRef.current || prefersReducedMotion()) {
        finish()
        return
      }
      playedRef.current = true
      muteInline(video)
      void video.play().catch(() => {
        finish()
      })
    }

    video.addEventListener('ended', finish)
    video.addEventListener('error', finish)

    const rect = frame.getBoundingClientRect()
    const alreadyVisible = rect.bottom > 0 && rect.top < window.innerHeight && rect.height > 0
    if (alreadyVisible || typeof IntersectionObserver === 'undefined') {
      playOnce()
      return () => {
        video.removeEventListener('ended', finish)
        video.removeEventListener('error', finish)
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.35)) {
          playOnce()
          observer.disconnect()
        }
      },
      { threshold: 0.35 },
    )
    observer.observe(frame)

    return () => {
      observer.disconnect()
      video.removeEventListener('ended', finish)
      video.removeEventListener('error', finish)
    }
  }, [showVideo])

  return (
    <div ref={frameRef} className="about-hero">
      <svg className="about-portrait-flourish" viewBox="0 0 320 180" aria-hidden="true" focusable="false">
        <path
          d="M214 28 C 248 18, 292 42, 286 78 C 280 112, 236 128, 214 108"
          fill="none"
          stroke="#F4B2A1"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M248 86 C 268 78, 292 92, 284 112 C 276 128, 250 126, 246 110"
          fill="none"
          stroke="#F4B2A1"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="about-hero-still"
        src={ABOUT_PORTRAIT_SRC}
        alt={ABOUT_PORTRAIT_ALT}
        width={864}
        height={1152}
        loading="eager"
        fetchPriority="high"
        decoding="async"
      />
      {mountVideo ? (
        <video
          ref={(node) => {
            videoRef.current = node
            if (node) muteInline(node)
          }}
          className="about-hero-video"
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          controls={false}
          width={864}
          height={1152}
          aria-hidden="true"
        >
          <source src={ABOUT_PORTRAIT_DRAW_MP4} type="video/mp4" />
          <source src={ABOUT_PORTRAIT_DRAW_WEBM} type="video/webm" />
        </video>
      ) : null}
    </div>
  )
}
