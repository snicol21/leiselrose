'use client'

import { RECEIPT_THANKS_SESSION_KEY, RECEIPT_UNDERLINE_PATH } from '@/lib/rose-draw'
import { RoseStroke, roseDrawClass, useRoseDrawOnView } from './RoseDraw'

export function ReceiptThankYou() {
  const { ref, phase } = useRoseDrawOnView({ sessionKey: RECEIPT_THANKS_SESSION_KEY })
  const drawClass = roseDrawClass(phase, 'receipt-thank-you')

  return (
    <div ref={ref} className={drawClass} aria-hidden="true">
      <span className="receipt-thank-you-script">Thank you</span>
      <svg
        className={roseDrawClass(phase, 'receipt-thank-you-line')}
        viewBox="0 0 240 14"
        width="240"
        height="14"
        aria-hidden="true"
        focusable="false"
      >
        <RoseStroke d={RECEIPT_UNDERLINE_PATH} width={1.3} delay={1800} duration={520} />
      </svg>
    </div>
  )
}
