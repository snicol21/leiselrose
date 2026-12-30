'use client'

import {
  CROSS_LEAF_A,
  CROSS_LEAF_B,
  CROSS_STEM_A,
  CROSS_STEM_B,
  SPIRAL_ROSE_PATH,
} from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke, useRoseDrawOnView } from './RoseDraw'

export function CrossingRoses() {
  const { ref, phase } = useRoseDrawOnView()

  return (
    <div ref={ref} className="crossing-roses" aria-hidden="true">
      <RoseDrawSvg viewBox="0 0 100 80" width={100} height={80} phase={phase}>
        <RoseStroke d={CROSS_STEM_A} width={1.4} delay={0} duration={620} />
        <RoseStroke d={CROSS_STEM_B} width={1.4} delay={80} duration={620} />
        <RoseStroke d={CROSS_LEAF_A} width={1.3} delay={420} duration={240} />
        <RoseStroke d={CROSS_LEAF_B} width={1.3} delay={500} duration={240} />
        <g transform="translate(76 26) scale(.42) translate(-30 -28)">
          <RoseStroke d={SPIRAL_ROSE_PATH} width={2.8} delay={700} duration={480} />
        </g>
        <g transform="translate(24 26) scale(.42) translate(-30 -28)">
          <RoseStroke d={SPIRAL_ROSE_PATH} width={2.8} delay={820} duration={480} />
        </g>
      </RoseDrawSvg>
    </div>
  )
}
