'use client'

import { useEffect, useState } from 'react'
import {
  BLOOM_LEAF_PATH,
  BLOOM_STEM_PATH,
  SPIRAL_ROSE_PATH,
  clientBudStorageKey,
  isRecentClient,
} from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke, roseDrawClass, type RoseDrawPhase } from './RoseDraw'

export function ClientBudBloom({ clientId, createdAt }: { clientId: number; createdAt?: string | null }) {
  const [phase, setPhase] = useState<RoseDrawPhase>('idle')
  const recent = isRecentClient(createdAt)

  useEffect(() => {
    if (!recent) return
    const frame = window.requestAnimationFrame(() => {
      const key = clientBudStorageKey(clientId)
      try {
        if (window.localStorage.getItem(key) === '1') {
          setPhase('complete')
          return
        }
        window.localStorage.setItem(key, '1')
      } catch {
        // Storage can be blocked. Still bloom once for this view.
      }
      setPhase('playing')
    })
    return () => window.cancelAnimationFrame(frame)
  }, [clientId, recent])

  if (!recent) return null

  return (
    <span className={roseDrawClass(phase === 'idle' ? 'complete' : phase, 'client-bud-bloom')} aria-hidden="true">
      <RoseDrawSvg viewBox="0 0 60 70" width={22} height={26} phase={phase === 'idle' ? 'complete' : phase}>
        <RoseStroke d={BLOOM_STEM_PATH} width={1.5} delay={0} duration={280} />
        <RoseStroke d={BLOOM_LEAF_PATH} width={1.4} delay={180} duration={220} />
        <g className="bud-rose">
          <RoseStroke d={SPIRAL_ROSE_PATH} width={1.6} delay={360} duration={340} />
        </g>
      </RoseDrawSvg>
    </span>
  )
}
