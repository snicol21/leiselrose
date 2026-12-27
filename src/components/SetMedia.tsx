import { AutoPlayVideo } from './AutoPlayVideo'
import {
  isVideoMedia,
  mediaDisplayUrl,
  mediaImageSizes,
  mediaSrcSet,
  videoPosterUrl,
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
  playback,
}: {
  media: SetMediaItem
  className?: string
  alt?: string
  compactBadge?: boolean
  display?: MediaSizeName
  loading?: 'eager' | 'lazy'
  fetchPriority?: 'high' | 'low' | 'auto'
  playback?: 'auto' | 'still'
}) {
  const video = isVideoMedia(media)
  const poster = video ? videoPosterUrl(media) : null
  const stillThumb =
    video &&
    Boolean(poster) &&
    (playback === 'still' || (playback !== 'auto' && display === 'thumb'))
  const renderVideo = Boolean(video && !stillThumb)
  const autoPlay = Boolean(renderVideo && (playback === 'auto' || display !== 'thumb'))
  const label = alt ?? media.alt ?? ''
  const framingStyle = photoFramingStyle(media)
  const src = renderVideo
    ? videoPreviewSrc(media.url)
    : poster || mediaDisplayUrl(media, display) || undefined
  const srcSet = renderVideo ? undefined : mediaSrcSet(media, display)
  const sizes = renderVideo ? undefined : mediaImageSizes(display)

  return (
    <span className={`set-media${compactBadge ? ' is-compact' : ''}`}>
      {renderVideo ? (
        <AutoPlayVideo
          className={className}
          src={src}
          poster={poster || undefined}
          autoPlay={autoPlay}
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
