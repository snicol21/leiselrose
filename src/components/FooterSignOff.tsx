'use client'

import { FOOTER_HEART_PATH, FOOTER_SIGNOFF_SESSION_KEY } from '@/lib/rose-draw'
import { RoseStroke, roseDrawClass, useRoseDrawOnView } from './RoseDraw'

export function FooterSignOff() {
  const { ref, phase } = useRoseDrawOnView({ sessionKey: FOOTER_SIGNOFF_SESSION_KEY })

  return (
    <div ref={ref} className={roseDrawClass(phase, 'footer-signoff')} aria-hidden="true">
      <span className="footer-signoff-script">xo, Leisel</span>
      <svg
        className={roseDrawClass(phase, 'footer-signoff-heart')}
        viewBox="0 0 24 24"
        width={22}
        height={22}
        aria-hidden="true"
        focusable="false"
      >
        <RoseStroke d={FOOTER_HEART_PATH} width={1.4} delay={1500} duration={520} />
      </svg>
    </div>
  )
}
