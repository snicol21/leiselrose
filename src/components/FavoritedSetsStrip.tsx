'use client'

import { useState } from 'react'
import { PickStrip } from './PickStrip'
import { RoseDividerDraw } from './RoseDividerDraw'
import { SetCard } from './SetCard'
import type { PublicLookbookSet } from '@/lib/privacy'
import './section-head.css'

export function FavoritedSetsStrip({
  sets,
  canEdit = false,
}: {
  sets: PublicLookbookSet[]
  canEdit?: boolean
}) {
  const [favorites, setFavorites] = useState(sets)
  if (!favorites.length) return null

  return (
    <section className="section">
      <div className="section-heading">
        <div className="section-head">
          <h2>Favorited sets</h2>
        </div>
        <RoseDividerDraw variant="vine" />
      </div>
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
