'use client'

import { CHIP_SWOOSH_PATH } from '@/lib/rose-draw'
import { RoseStroke, roseDrawClass } from './RoseDraw'

export function ChipSwoosh({ active, redrawKey }: { active: boolean; redrawKey: string }) {
  if (!active) return null
  return (
    <svg
      key={redrawKey}
      className={roseDrawClass('playing', 'chip-swoosh')}
      viewBox="0 0 60 8"
      width={60}
      height={8}
      aria-hidden="true"
      focusable="false"
    >
      <RoseStroke d={CHIP_SWOOSH_PATH} width={1.3} delay={0} duration={420} />
    </svg>
  )
}
