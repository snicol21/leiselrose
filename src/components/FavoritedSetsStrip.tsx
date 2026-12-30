'use client'

import { useState, type ReactNode } from 'react'
import { PickStrip } from './PickStrip'
import { SetCard } from './SetCard'
import type { PublicLookbookSet } from '@/lib/privacy'
import './section-head.css'

export function FavoritedSetsStrip({
  sets,
  canEdit = false,
  heading,
}: {
  sets: PublicLookbookSet[]
  canEdit?: boolean
  heading: ReactNode
}) {
  const [favorites, setFavorites] = useState(sets)
  if (!favorites.length) return null

  return (
    <section className="section">
      {heading}
      <PickStrip size="compact">
        {favorites.map((set, index) => (
          <SetCard
            key={set.id}
            set={set}
            href={`/lookbook/${set.id}`}
            editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
            sharePath={`/sets/${set.id}`}
            eager={index < 2}
            size="compact"
            onHeartChange={(next) => {
              if (!next.hearted) {
                setFavorites((current) => current.filter((item) => item.id !== set.id))
              }
            }}
          />
        ))}
      </PickStrip>
    </section>
  )
}
