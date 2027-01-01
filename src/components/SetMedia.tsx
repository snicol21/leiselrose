import { AutoPlayVideo } from './AutoPlayVideo'
import { BlurUpImage } from './BlurUpMedia'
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
import { videoInlinePlaybackUrl, videoOriginalPlaybackUrl, videoRenditionUrl } from '@/lib/video-rendition'
import { photoFramingStyle } from '@/lib/photo-framing'

type SetMediaItem = MediaLike & {
  alt?: string | null
}

function VideoBadge() {
  return (
    <span className="video-badge" aria-hidden="true">
      <span className="video-badge-icon" />
      <span className="video-badge-label">Video</span>
    </span>
  )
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
  lcpPoster = false,
}: {
  media: SetMediaItem
  className?: string
  alt?: string
  compactBadge?: boolean
  display?: MediaSizeName
  loading?: 'eager' | 'lazy'
  fetchPriority?: 'high' | 'low' | 'auto'
  playback?: 'auto' | 'still'
  lcpPoster?: boolean
}) {
  const video = isVideoMedia(media)
  const poster = video ? videoPosterUrl(media) : null
  const renditionUrl = video ? videoRenditionUrl(media) : null
  const gridCard = display === 'card' && playback == null
  const posterOnlyCard = Boolean(gridCard && video && poster && !renditionUrl)
  const stillThumb =
    video &&
    Boolean(poster) &&
    (playback === 'still' || posterOnlyCard || (playback !== 'auto' && display === 'thumb'))
  const renderVideo = Boolean(video && !stillThumb)
  const autoPlay = Boolean(renderVideo && (playback === 'auto' || display !== 'thumb'))
  const label = alt ?? media.alt ?? ''
  const framingStyle = photoFramingStyle(media)
  const inlineUrl = renderVideo ? (gridCard ? renditionUrl : videoInlinePlaybackUrl(media)) : null
  const originalUrl = renderVideo ? videoOriginalPlaybackUrl(media) : null
  const src = renderVideo
    ? videoPreviewSrc(inlineUrl)
    : poster || mediaDisplayUrl(media, display) || undefined
  const fallbackSrc =
    renderVideo && !gridCard && originalUrl && originalUrl !== inlineUrl ? videoPreviewSrc(originalUrl) : undefined
  const srcSet = renderVideo ? undefined : mediaSrcSet(media, display)
  const sizes = renderVideo ? undefined : mediaImageSizes(display)
  const badge = video ? <VideoBadge /> : null

  if (renderVideo) {
    return (
      <AutoPlayVideo
        className={className}
        src={src}
        fallbackSrc={fallbackSrc}
        poster={poster || undefined}
        autoPlay={autoPlay}
        ariaLabel={label || 'Nail clip'}
        style={framingStyle}
        compactBadge={compactBadge}
        blurDataURL={media.blurDataURL}
        dominantColor={media.dominantColor}
        badge={badge}
        eagerPoster={lcpPoster}
        fetchPriority={lcpPoster ? 'high' : fetchPriority}
        posterSrc={lcpPoster ? media.thumbUrl || poster || undefined : undefined}
        posterDesktopSrc={lcpPoster ? media.cardUrl || media.thumbUrl || poster || undefined : undefined}
      />
    )
  }

  return (
    <BlurUpImage
      className={className}
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      alt={label}
      draggable={false}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      framingStyle={framingStyle}
      compactBadge={compactBadge}
      blurDataURL={media.blurDataURL}
      dominantColor={media.dominantColor}
      badge={badge}
    />
  )
}
