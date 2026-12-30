'use client'

import { HEADING_DIVIDER_VIEWBOX, SWASH_LEAF_PATHS, SWASH_PATH, type HeadingDividerVariant } from '@/lib/heading-divider'
import { VINE_LEAF_PATHS, VINE_ROSE_PATH, VINE_STEM_PATH } from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke, useRoseDrawOnView } from './RoseDraw'

function VineStrokes() {
  return (
    <>
      <RoseStroke d={VINE_STEM_PATH} width={1.4} delay={0} duration={720} />
      <RoseStroke d={VINE_LEAF_PATHS[0]} width={1.3} delay={420} duration={360} />
      <RoseStroke d={VINE_LEAF_PATHS[1]} width={1.3} delay={560} duration={360} />
      <RoseStroke d={VINE_LEAF_PATHS[2]} width={1.3} delay={700} duration={360} />
      <RoseStroke d={VINE_ROSE_PATH} width={1.35} delay={980} duration={620} />
    </>
  )
}

function SwashStrokes() {
  return (
    <>
      <RoseStroke d={SWASH_PATH} width={1.45} delay={0} duration={900} />
      <RoseStroke d={SWASH_LEAF_PATHS[0]} width={1.3} delay={520} duration={360} />
      <RoseStroke d={SWASH_LEAF_PATHS[1]} width={1.3} delay={780} duration={360} />
    </>
  )
}

export function RoseDividerDraw({ variant }: { variant: HeadingDividerVariant }) {
  const { ref, phase } = useRoseDrawOnView()

  return (
    <div ref={ref} className="rose-vine-divider" aria-hidden="true" data-divider={variant}>
      <RoseDrawSvg viewBox={HEADING_DIVIDER_VIEWBOX} width="100%" height={44} phase={phase}>
        {variant === 'alt' ? <SwashStrokes /> : <VineStrokes />}
      </RoseDrawSvg>
    </div>
  )
}
