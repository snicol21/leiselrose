'use client'

import { WELCOME_STROKE_PATH, WELCOME_STROKE_SESSION_KEY } from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke, useRoseDrawOnView } from './RoseDraw'

export function WelcomeBackStroke() {
  const { ref, phase } = useRoseDrawOnView({ sessionKey: WELCOME_STROKE_SESSION_KEY })

  return (
    <div ref={ref} className="welcome-back-stroke" aria-hidden="true">
      <RoseDrawSvg viewBox="0 0 300 30" width="100%" height={30} phase={phase}>
        <RoseStroke d={WELCOME_STROKE_PATH} width={1.5} delay={0} duration={1100} />
      </RoseDrawSvg>
    </div>
  )
}
