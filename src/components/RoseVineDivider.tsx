'use client'

import { VINE_LEAF_PATHS, VINE_ROSE_PATH, VINE_STEM_PATH } from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke, useRoseDrawOnView } from './RoseDraw'

export function RoseVineDivider() {
  const { ref, phase } = useRoseDrawOnView()

  return (
    <div ref={ref} className="rose-vine-divider" aria-hidden="true">
      <RoseDrawSvg viewBox="0 0 320 44" width="100%" height={44} phase={phase}>
        <RoseStroke d={VINE_STEM_PATH} width={1.4} delay={0} duration={720} />
        <RoseStroke d={VINE_LEAF_PATHS[0]} width={1.3} delay={420} duration={360} />
        <RoseStroke d={VINE_LEAF_PATHS[1]} width={1.3} delay={560} duration={360} />
        <RoseStroke d={VINE_LEAF_PATHS[2]} width={1.3} delay={700} duration={360} />
        <RoseStroke d={VINE_ROSE_PATH} width={1.35} delay={980} duration={620} />
      </RoseDrawSvg>
    </div>
  )
}
