'use client'

import Link from 'next/link'
import { useState } from 'react'
import { HeartButton } from './HeartButton'
import { SetMedia } from './SetMedia'
import type { PublicLookbookSet } from '@/lib/privacy'

export function FavoritedSetsStrip({ sets }: { sets: PublicLookbookSet[] }) {
  const [favorites, setFavorites] = useState(sets)
  if (!favorites.length) return null

  return (
    <section className="section favorited-sets">
      <div className="section-head">
        <h2>Favorited sets</h2>
      </div>
      <div className="favorited-sets-strip">
        {favorites.map((set) => (
          <article className="favorited-set-card" key={set.id}>
            <div className="favorited-set-media">
              <Link className="favorited-set-link" href={`/lookbook/${set.id}`}>
                {set.photos[0] ? (
                  <SetMedia
                    media={set.photos[0]}
                    className="favorited-set-photo"
                    alt={set.photos[0].alt}
                    display="thumb"
                    playback="auto"
                    loading="lazy"
                  />
                ) : (
                  <div className="favorited-set-photo" />
                )}
              </Link>
              <div className="card-photo-actions">
                <HeartButton
                  className="card-action"
                  setId={set.id}
                  title={set.title}
                  hearted
                  count={set.heartCount || 1}
                  onChange={(next) => {
                    if (!next.hearted) {
                      setFavorites((current) => current.filter((item) => item.id !== set.id))
                    }
                  }}
                />
              </div>
            </div>
            <Link className="favorited-set-link" href={`/lookbook/${set.id}`}>
              <span>{set.title}</span>
            </Link>
          </article>
        ))}
      </div>
    </section>
  )
}
