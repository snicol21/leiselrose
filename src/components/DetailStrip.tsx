import type { PublicPhoto } from '@/lib/privacy'

export function DetailStrip({
  photo,
  compact = false,
}: {
  photo?: PublicPhoto | null
  compact?: boolean
}) {
  if (!photo?.url) return null
  return (
    <figure className={`detail-strip${compact ? ' is-compact' : ''}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.url} alt={photo.alt || 'Close-up nail strip'} />
    </figure>
  )
}
