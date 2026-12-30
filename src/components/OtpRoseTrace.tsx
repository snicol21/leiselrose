'use client'

import { OTP_VINE_PATH } from '@/lib/rose-draw'
import { DelayedLoading } from './DelayedLoading'
import { RoseStroke, roseDrawClass } from './RoseDraw'
import './rose-draw.css'

export function OtpRoseTrace({ playId, delay = 0 }: { playId: number; delay?: number }) {
  if (!playId) return null
  return (
    <svg
      key={playId}
      className={roseDrawClass('playing', 'otp-rose-trace')}
      viewBox="0 0 44 52"
      aria-hidden="true"
      focusable="false"
    >
      <RoseStroke
        d="M8 6 h28 a6 6 0 0 1 6 6 v28 a6 6 0 0 1 -6 6 h-28 a6 6 0 0 1 -6 -6 v-28 a6 6 0 0 1 6 -6z"
        width={1.3}
        delay={delay}
        duration={520}
      />
    </svg>
  )
}

export function OtpSendVine({ active }: { active: boolean }) {
  return (
    <DelayedLoading active={active}>
      <svg className={roseDrawClass('playing', 'otp-send-vine')} viewBox="0 0 300 30" width="100%" height={28} aria-hidden="true" focusable="false">
        <RoseStroke d={OTP_VINE_PATH} width={1.4} delay={0} duration={1100} />
      </svg>
    </DelayedLoading>
  )
}
