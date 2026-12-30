'use client'

import { CORNER_CURL_PATH } from '@/lib/rose-draw'
import { RoseStroke, roseDrawClass, useRoseDrawOnView } from './RoseDraw'

const CORNERS = [
  { className: 'is-tl', delay: 0 },
  { className: 'is-tr', delay: 180 },
  { className: 'is-br', delay: 360 },
  { className: 'is-bl', delay: 540 },
] as const

export function PhotoCornerFlourishes() {
  const { ref, phase } = useRoseDrawOnView({ threshold: 0.2 })

  return (
    <div ref={ref} className="photo-corner-flourishes" aria-hidden="true">
      {CORNERS.map((corner) => (
        <svg
          key={corner.className}
          className={roseDrawClass(phase, `photo-corner-flourish ${corner.className}`)}
          viewBox="0 0 30 30"
          width={34}
          height={34}
          aria-hidden="true"
          focusable="false"
        >
          <RoseStroke d={CORNER_CURL_PATH} width={1.35} delay={corner.delay} duration={700} />
        </svg>
      ))}
    </div>
  )
}
