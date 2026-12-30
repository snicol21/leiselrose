'use client'

import { useEffect, useState } from 'react'
import { BLOOM_LEAF_PATH, BLOOM_STEM_PATH, SPIRAL_ROSE_PATH } from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke } from './RoseDraw'

export function FavoriteRoseBloom({ playId }: { playId: number }) {
  const [fading, setFading] = useState(false)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    if (!playId) return
    const fadeAt = window.setTimeout(() => setFading(true), 1220)
    const hideAt = window.setTimeout(() => setHidden(true), 1500)
    return () => {
      window.clearTimeout(fadeAt)
      window.clearTimeout(hideAt)
    }
  }, [playId])

  if (!playId || hidden) return null

  return (
    <span className={`favorite-rose-bloom${fading ? ' is-fading' : ''}`} aria-hidden="true">
      <RoseDrawSvg viewBox="0 0 60 70" width={60} height={70} phase="playing">
        <RoseStroke d={BLOOM_STEM_PATH} width={1.4} delay={0} duration={420} />
        <RoseStroke d={BLOOM_LEAF_PATH} width={1.3} delay={280} duration={360} />
        <RoseStroke d={SPIRAL_ROSE_PATH} width={1.4} delay={520} duration={620} />
      </RoseDrawSvg>
    </span>
  )
}
