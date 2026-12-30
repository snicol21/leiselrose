'use client'

import { TODAY_CIRCLE_PATH } from '@/lib/rose-draw'
import { RoseStroke, roseDrawClass, useRoseDrawOnView } from './RoseDraw'

export function TodayCircle() {
  const { ref, phase } = useRoseDrawOnView({ threshold: 0.4 })

  return (
    <span ref={ref} className="today-circle-wrap" aria-hidden="true">
      <svg
        className={roseDrawClass(phase, 'today-circle')}
        viewBox="0 0 40 34"
        width={40}
        height={34}
        aria-hidden="true"
        focusable="false"
      >
        <RoseStroke d={TODAY_CIRCLE_PATH} width={1.35} delay={0} duration={700} />
      </svg>
    </span>
  )
}
