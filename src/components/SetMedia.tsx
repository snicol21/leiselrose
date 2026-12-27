import { AutoPlayVideo } from './AutoPlayVideo'
import {
  isVideoMedia,
  mediaDisplayUrl,
  mediaImageSizes,
  mediaSrcSet,
  videoPreviewSrc,
  type MediaLike,
  type MediaSizeName,
} from '@/lib/media'
import { photoFramingStyle } from '@/lib/photo-framing'

type SetMediaItem = MediaLike & {
  alt?: string | null
}

export function SetMedia({
  media,
  className,
  alt,
  compactBadge = false,
  display = 'full',
  loading = 'lazy',
  fetchPriority,
}: {
  media: SetMediaItem
  className?: string
  alt?: string
  compactBadge?: boolean
  display?: MediaSizeName
  loading?: 'eager' | 'lazy'
  fetchPriority?: 'high' | 'low' | 'auto'
}) {
  const video = isVideoMedia(media)
  const label = alt ?? media.alt ?? ''
  const framingStyle = photoFramingStyle(media)
  const src = video ? videoPreviewSrc(media.url) : mediaDisplayUrl(media, display) || undefined
  const srcSet = video ? undefined : mediaSrcSet(media, display)
  const sizes = video ? undefined : mediaImageSizes(display)

  return (
    <span className={`set-media${compactBadge ? ' is-compact' : ''}`}>
      {video ? (
        <AutoPlayVideo
          className={className}
          src={src}
          autoPlay={display !== 'thumb'}
          ariaLabel={label || 'Nail clip'}
          style={framingStyle}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className={className}
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          alt={label}
          draggable={false}
          loading={loading}
          decoding="async"
          fetchPriority={fetchPriority}
          style={framingStyle}
        />
      )}
      {video ? (
        <span className="video-badge" aria-hidden="true">
          <span className="video-badge-icon" />
          <span className="video-badge-label">Video</span>
        </span>
      ) : null}
    </span>
  )
}
