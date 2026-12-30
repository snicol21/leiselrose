'use client'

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
  if (!message && !done) return null
  const progress = Math.min(1, Math.max(0, ratio))

  return (
    <div className="upload-progress-meter" role="status" aria-live="polite">
      {done ? (
        <SavedCheckSprout />
      ) : (
        <svg className="upload-progress-ring" viewBox="0 0 36 36" width={36} height={36} aria-hidden="true" focusable="false">
          <circle cx="18" cy="18" r="15" pathLength={1} strokeDashoffset={1 - progress} />
        </svg>
      )}
      <p className="meta">{done ? 'Upload finished' : message}</p>
    </div>
  )
}
