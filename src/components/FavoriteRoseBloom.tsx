'use client'

import { useEffect, useState } from 'react'
import { prefersReducedMotion, BLOOM_LEAF_PATH, BLOOM_STEM_PATH, SPIRAL_ROSE_PATH } from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke } from './RoseDraw'

function bloomPrefersReducedMotion() {
  if (typeof window === 'undefined') return false
  return prefersReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)'))
}

function FavoriteRoseBloomPlay() {
  const [fading, setFading] = useState(false)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const fadeAt = window.setTimeout(() => setFading(true), 1220)
    const hideAt = window.setTimeout(() => setHidden(true), 1500)
    return () => {
      window.clearTimeout(fadeAt)
      window.clearTimeout(hideAt)
    }
  }, [])

  if (hidden) return null

  return (
    <span
      className={`favorite-rose-bloom${fading ? ' is-fading' : ''}`}
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target !== event.currentTarget) return
        setHidden(true)
      }}
    >
      <RoseDrawSvg viewBox="0 0 60 70" width={60} height={70} phase="playing">
        <RoseStroke d={BLOOM_STEM_PATH} width={1.4} delay={0} duration={420} />
        <RoseStroke d={BLOOM_LEAF_PATH} width={1.3} delay={280} duration={360} />
        <RoseStroke d={SPIRAL_ROSE_PATH} width={1.4} delay={520} duration={620} />
      </RoseDrawSvg>
    </span>
  )
}

export function FavoriteRoseBloom({ playId }: { playId: number }) {
  if (!playId || bloomPrefersReducedMotion()) return null
  return <FavoriteRoseBloomPlay key={playId} />
}
