'use client'

import { INVITE_RIBBON_PATH, INVITE_WELCOME_SESSION_KEY } from '@/lib/rose-draw'
import { RoseStroke, roseDrawClass, useRoseDrawOnView } from './RoseDraw'

export function InviteWelcome() {
  const { ref, phase } = useRoseDrawOnView({ sessionKey: INVITE_WELCOME_SESSION_KEY })

  return (
    <div ref={ref} className={roseDrawClass(phase, 'invite-welcome')} aria-hidden="true">
      <span className="invite-welcome-script">You&apos;re invited</span>
      <svg
        className={roseDrawClass(phase, 'invite-ribbon')}
        viewBox="0 0 180 24"
        width={180}
        height={24}
        aria-hidden="true"
        focusable="false"
      >
        <RoseStroke d={INVITE_RIBBON_PATH} width={1.4} delay={1600} duration={700} />
      </svg>
    </div>
  )
}
