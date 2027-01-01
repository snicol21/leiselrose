'use client'

import {
  useEffect,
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
  blurDataURL,
  dominantColor,
  poster,
  framingStyle,
  badge,
  children,
}: {
  className?: string
  compactBadge?: boolean
  ready: boolean
  blurDataURL?: string | null
  dominantColor?: string | null
  poster?: string | null
  framingStyle?: CSSProperties
  badge?: ReactNode
  children: ReactNode
}) {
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
  return (
    <span className={`set-media${compactBadge ? ' is-compact' : ''}${ready ? ' is-ready' : ''}${className ? ` ${className}` : ''}`}>
      <span
        className={poster ? 'set-media-placeholder' : mediaPlaceholderClass({ blurDataURL, dominantColor })}
        style={placeholderStyle}
        aria-hidden="true"
      />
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
  const [readySrc, setReadySrc] = useState<string | null>(null)
  const src = typeof imgProps.src === 'string' ? imgProps.src : ''
  const ready = Boolean(src && readySrc === src)

  useEffect(() => {
    const image = imageRef.current
    if (!image || !src || !image.complete || image.naturalWidth <= 0) return
    const markReady = () => setReadySrc(src)
    if (typeof image.decode === 'function') {
      void image.decode().then(markReady).catch(markReady)
      return
    }
    markReady()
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
      blurDataURL={blurDataURL}
      dominantColor={dominantColor}
      framingStyle={framingStyle}
      badge={badge}
    >

      <img
        {...imgProps}
        alt={imgProps.alt ?? ''}
        ref={imageRef}
        className={className}
        style={{ ...framingStyle, ...imgProps.style }}
        onLoad={(event) => {
          const image = event.currentTarget
          const markReady = () => {
            if (src) setReadySrc(src)
          }
          if (typeof image.decode === 'function') {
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
