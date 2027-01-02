'use client'

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ImgHTMLAttributes,
  type ReactNode,
} from 'react'
import {
  CLIP_PRELOAD_ROOT_MARGIN,
  prefersConstrainedMediaNetwork,
} from '@/lib/clip-preload'
import { isBlurDataURL, isDominantColor } from '@/lib/media-placeholder-shared'
import { mediaAlreadyReady, mediaFrame, rememberReadyMedia } from '@/lib/media-ready-cache'

export function mediaPlaceholderStyle(input: {
  blurDataURL?: string | null
  dominantColor?: string | null
}): CSSProperties {
  if (isBlurDataURL(input.blurDataURL)) {
    return {
      backgroundImage: `url("${input.blurDataURL}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundColor: isDominantColor(input.dominantColor) ? input.dominantColor ?? '#0B0A0C' : '#0B0A0C',
    }
  }
  if (isDominantColor(input.dominantColor)) {
    return { backgroundColor: input.dominantColor ?? '#0B0A0C' }
  }
  return {}
}

export function mediaPlaceholderClass(input: {
  blurDataURL?: string | null
  dominantColor?: string | null
}): string {
  if (isBlurDataURL(input.blurDataURL) || isDominantColor(input.dominantColor)) {
    return 'set-media-placeholder'
  }
  return 'set-media-placeholder is-shimmer'
}

export function BlurUpFrame({
  className,
  compactBadge = false,
  ready,
  instant = false,
  blurDataURL,
  dominantColor,
  poster,
  holdSrc,
  framingStyle,
  badge,
  children,
}: {
  className?: string
  compactBadge?: boolean
  ready: boolean
  instant?: boolean
  blurDataURL?: string | null
  dominantColor?: string | null
  poster?: string | null
  holdSrc?: string | null
  framingStyle?: CSSProperties
  badge?: ReactNode
  children: ReactNode
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const held = mediaFrame(holdSrc, poster)
  const placeholderStyle = {
    ...mediaPlaceholderStyle({ blurDataURL, dominantColor }),
    ...(poster
      ? {
          backgroundImage: `url("${poster}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : {}),
    ...framingStyle,
  }
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const frame = mediaFrame(holdSrc, poster)
    if (!canvas || !frame) return
    canvas.width = frame.width
    canvas.height = frame.height
    canvas.getContext('2d')?.drawImage(frame, 0, 0)
  }, [holdSrc, poster, ready])
  return (
    <span className={`set-media${compactBadge ? ' is-compact' : ''}${ready ? ' is-ready' : ''}${instant ? ' is-instant' : ''}${className ? ` ${className}` : ''}`}>
      <span
        className={poster ? 'set-media-placeholder' : mediaPlaceholderClass({ blurDataURL, dominantColor })}
        style={placeholderStyle}
        aria-hidden="true"
      />
      {held ? (
        <canvas
          ref={canvasRef}
          className="set-media-placeholder"
          style={framingStyle}
          aria-hidden="true"
        />
      ) : null}
      {children}
      {badge}
    </span>
  )
}

export function BlurUpImage({
  blurDataURL,
  dominantColor,
  framingStyle,
  compactBadge,
  badge,
  className,
  onLoad,
  ...imgProps
}: ImgHTMLAttributes<HTMLImageElement> & {
  blurDataURL?: string | null
  dominantColor?: string | null
  framingStyle?: CSSProperties
  compactBadge?: boolean
  badge?: ReactNode
}) {
  const imageRef = useRef<HTMLImageElement | null>(null)
  const src = typeof imgProps.src === 'string' ? imgProps.src : ''
  const [readySrc, setReadySrc] = useState<string | null>(() => (mediaAlreadyReady(src) ? src : null))
  const [instant, setInstant] = useState(() => mediaAlreadyReady(src))
  const ready = Boolean(src && readySrc === src)

  useLayoutEffect(() => {
    const image = imageRef.current
    if (!image || !src) return
    if (mediaAlreadyReady(src) || mediaAlreadyReady(image.currentSrc) || (image.complete && image.naturalWidth > 0)) {
      rememberReadyMedia(src, image)
      rememberReadyMedia(image.currentSrc, image)
      setInstant(true)
      setReadySrc(src)
    }
  }, [src])

  useEffect(() => {
    const image = imageRef.current
    if (!image || imgProps.loading !== 'lazy') return
    if (prefersConstrainedMediaNetwork()) return
    if (typeof IntersectionObserver === 'undefined') {
      image.loading = 'eager'
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        image.loading = 'eager'
        observer.disconnect()
      },
      { rootMargin: CLIP_PRELOAD_ROOT_MARGIN },
    )
    observer.observe(image)
    return () => observer.disconnect()
  }, [imgProps.loading, src])

  return (
    <BlurUpFrame
      compactBadge={compactBadge}
      ready={ready}
      instant={instant}
      blurDataURL={blurDataURL}
      dominantColor={dominantColor}
      holdSrc={src || undefined}
      framingStyle={framingStyle}
      badge={badge}
    >

      <img
        {...imgProps}
        alt={imgProps.alt ?? ''}
        ref={imageRef}
        className={className}
        loading={
          typeof document !== 'undefined' && document.documentElement.dataset.mediaRestore === '1'
            ? 'eager'
            : imgProps.loading
        }
        decoding={
          typeof document !== 'undefined' && document.documentElement.dataset.mediaRestore === '1'
            ? 'sync'
            : imgProps.decoding
        }
        style={{ ...framingStyle, ...imgProps.style }}
        onLoad={(event) => {
          const image = event.currentTarget
          const markReady = () => {
            if (src) setReadySrc(src)
          }
          rememberReadyMedia(src, image)
          rememberReadyMedia(image.currentSrc, image)
          if (image.complete && image.naturalWidth > 0) {
            setInstant(true)
            markReady()
          } else if (typeof image.decode === 'function') {
            void image.decode().then(markReady).catch(markReady)
          } else {
            markReady()
          }
          onLoad?.(event)
        }}
      />
    </BlurUpFrame>
  )
}
