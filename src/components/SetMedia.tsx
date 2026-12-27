import { isVideoMedia, type MediaLike } from '@/lib/media'
import { photoFramingStyle } from '@/lib/photo-framing'

type SetMediaItem = MediaLike & {
  alt?: string | null
}

export function SetMedia({
  media,
  className,
  alt,
  compactBadge = false,
}: {
  media: SetMediaItem
  className?: string
  alt?: string
  compactBadge?: boolean
}) {
  const video = isVideoMedia(media)
  const label = alt ?? media.alt ?? ''
  const framingStyle = photoFramingStyle(media)

  return (
    <span className={`set-media${compactBadge ? ' is-compact' : ''}`}>
      {video ? (
        <video
          className={className}
          src={media.url || undefined}
          muted
          loop
          playsInline
          autoPlay
          preload="metadata"
          aria-label={label || 'Nail clip'}
          draggable={false}
          style={framingStyle}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={className} src={media.url || undefined} alt={label} draggable={false} style={framingStyle} />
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
