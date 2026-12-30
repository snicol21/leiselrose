'use client'

import { useEffect, useState } from 'react'
import { SAVED_CHECK_PATH, SAVED_LEAF_PATH } from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke, type RoseDrawPhase } from './RoseDraw'

export function SavedCheckSprout() {
  const [phase, setPhase] = useState<RoseDrawPhase>('playing')

  useEffect(() => {
    const timeout = window.setTimeout(() => setPhase('complete'), 900)
    return () => window.clearTimeout(timeout)
  }, [])

  return (
    <span className="saved-check-sprout" aria-hidden="true">
      <RoseDrawSvg viewBox="0 0 30 30" width={30} height={30} phase={phase}>
        <RoseStroke d={SAVED_CHECK_PATH} width={1.5} delay={0} duration={380} />
        <RoseStroke d={SAVED_LEAF_PATH} width={1.35} delay={420} duration={360} className="is-leaf" />
      </RoseDrawSvg>
    </span>
  )
}
