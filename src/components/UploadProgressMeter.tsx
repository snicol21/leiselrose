'use client'

import { DelayedLoading } from './DelayedLoading'
import { SavedCheckSprout } from './SavedCheckSprout'
import './rose-draw.css'

export function UploadProgressMeter({
  message,
  ratio,
  done = false,
}: {
  message: string
  ratio: number
  done?: boolean
}) {
  const active = Boolean(message) && !done
  const progress = Math.min(1, Math.max(0, ratio))

  if (done) {
    return (
      <div className="upload-progress-meter" role="status" aria-live="polite">
        <SavedCheckSprout />
        <p className="meta">Upload finished</p>
      </div>
    )
  }

  return (
    <DelayedLoading active={active}>
      <div className="upload-progress-meter" role="status" aria-live="polite">
        <svg className="upload-progress-ring" viewBox="0 0 36 36" width={36} height={36} aria-hidden="true" focusable="false">
          <circle cx="18" cy="18" r="15" pathLength={1} strokeDashoffset={1 - progress} />
        </svg>
        <p className="meta">{message}</p>
      </div>
    </DelayedLoading>
  )
}
