'use client'

import { SPIRAL_ROSE_PATH } from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke, roseDrawClass, useRoseDrawOnView } from './RoseDraw'

export function TinyRoseMark() {
  const { ref, phase } = useRoseDrawOnView({ threshold: 0.3 })

  return (
    <span ref={ref} className="tiny-rose-mark" aria-hidden="true">
      <RoseDrawSvg viewBox="0 0 60 70" width={18} height={21} phase={phase}>
        <RoseStroke d={SPIRAL_ROSE_PATH} width={2.4} delay={0} duration={620} />
      </RoseDrawSvg>
    </span>
  )
}

export function EarningsSwoosh({ playId }: { playId: string }) {
  return (
    <svg
      key={playId}
      className={roseDrawClass('playing', 'earnings-swoosh')}
      viewBox="0 0 60 8"
      width={60}
      height={8}
      aria-hidden="true"
      focusable="false"
    >
      <RoseStroke d="M3 5 C 18 1, 36 8, 57 3" width={1.3} delay={0} duration={420} />
    </svg>
  )
}
