'use client'

import {
  EMPTY_FINGER_PATH,
  EMPTY_NAIL_PATH,
  EMPTY_NAIL_ROSE_TRANSFORM,
  SPIRAL_ROSE_PATH,
} from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke, useRoseDrawOnView } from './RoseDraw'

export function EmptyNailSketch() {
  const { ref, phase } = useRoseDrawOnView()

  return (
    <div ref={ref} className="empty-nail-sketch" aria-hidden="true">
      <RoseDrawSvg viewBox="0 0 100 110" width={100} height={110} phase={phase}>
        <RoseStroke d={EMPTY_FINGER_PATH} width={1.5} delay={0} duration={520} />
        <RoseStroke d="M36 104 q14 -4 28 0" width={1.2} delay={280} duration={320} className="is-muted" />
        <RoseStroke d={EMPTY_NAIL_PATH} width={1.45} delay={360} duration={420} />
        <g transform={EMPTY_NAIL_ROSE_TRANSFORM}>
          <RoseStroke d={SPIRAL_ROSE_PATH} width={2.8} delay={760} duration={420} />
          <RoseStroke d="M30 41 q-2 8 0 14" width={2.8} delay={1080} duration={320} />
          <RoseStroke d="M30 50 q-8 -1 -11 -7 q8 0 11 7z" width={2.8} delay={1180} duration={320} />
        </g>
        <RoseStroke d="M84 18 v12" width={1.3} delay={1280} duration={300} />
        <RoseStroke d="M78 24 h12" width={1.3} delay={1320} duration={300} />
        <RoseStroke d="M14 34 v8" width={1.3} delay={1360} duration={300} />
        <RoseStroke d="M10 38 h8" width={1.3} delay={1400} duration={300} />
      </RoseDrawSvg>
    </div>
  )
}
