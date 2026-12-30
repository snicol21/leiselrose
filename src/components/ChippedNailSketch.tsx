'use client'

import {
  EMPTY_FINGER_PATH,
  EMPTY_NAIL_PATH,
  EMPTY_NAIL_ROSE_TRANSFORM,
  NAIL_CRACK_PATH,
  SPIRAL_ROSE_PATH,
} from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke, useRoseDrawOnView } from './RoseDraw'

export function ChippedNailSketch() {
  const { ref, phase } = useRoseDrawOnView()

  return (
    <div ref={ref} className="chipped-nail-sketch" aria-hidden="true">
      <RoseDrawSvg viewBox="0 0 100 110" width={100} height={110} phase={phase}>
        <RoseStroke d={EMPTY_FINGER_PATH} width={1.5} delay={0} duration={520} />
        <RoseStroke d="M36 104 q14 -4 28 0" width={1.2} delay={280} duration={320} className="is-muted" />
        <RoseStroke d={EMPTY_NAIL_PATH} width={1.45} delay={360} duration={420} />
        <g transform={EMPTY_NAIL_ROSE_TRANSFORM}>
          <RoseStroke d={SPIRAL_ROSE_PATH} width={2.8} delay={760} duration={420} />
        </g>
        <RoseStroke d={NAIL_CRACK_PATH} width={1.3} delay={1100} duration={360} className="nail-crack" />
      </RoseDrawSvg>
    </div>
  )
}
