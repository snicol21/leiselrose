'use client'

import { useEffect, useState } from 'react'

type Photo = { url: string; alt: string }

export function LookbookPhotos({ photos }: { photos: Photo[] }) {
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    if (active == null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActive(null)
      if (event.key === 'ArrowRight') setActive((index) => (index == null ? index : (index + 1) % photos.length))
      if (event.key === 'ArrowLeft') {
        setActive((index) => (index == null ? index : (index - 1 + photos.length) % photos.length))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, photos.length])

  if (!photos.length) return null

  const current = active != null ? photos[active] : null

  return (
    <>
      <div className="card-grid lookbook-photos">
        {photos.map((photo, index) => (
          <button
            key={photo.url}
            className="photo-open"
            type="button"
            onClick={() => setActive(index)}
            aria-label={`View photo ${index + 1}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="detail-photo card" src={photo.url} alt={photo.alt} />
          </button>
        ))}
      </div>
      {current ? (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={current.alt}>
          <button className="lightbox-backdrop" type="button" aria-label="Close photo" onClick={() => setActive(null)} />
          <div className="lightbox-frame">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.url} alt={current.alt} />
            <button className="btn btn-ghost lightbox-close" type="button" onClick={() => setActive(null)}>
              Close
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}
