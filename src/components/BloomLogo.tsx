'use client'

import { useSyncExternalStore } from 'react'

const BLOOM_KEY = 'lr-logo-bloomed'
let bloomDecision: boolean | null = null

function decideBloom() {
  if (bloomDecision !== null) return bloomDecision
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const seen = sessionStorage.getItem(BLOOM_KEY) === '1'
  bloomDecision = !reduced && !seen
  if (bloomDecision) sessionStorage.setItem(BLOOM_KEY, '1')
  return bloomDecision
}

export function BloomLogo() {
  const bloom = useSyncExternalStore(
    () => () => {},
    decideBloom,
    () => false,
  )

  return (
    <span className={`lr-logo lr-logo-hero${bloom ? ' is-blooming' : ''}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/leisel-rose-wordmark.png"
        alt="Leisel Rose"
        className="lr-logo-img"
        width={825}
        height={320}
      />
    </span>
  )
}
