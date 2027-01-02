import type { CSSProperties, ReactNode } from 'react'
import { setCoverTransitionName } from '@/lib/motion'

export function SetCoverMark({
  setId,
  children,
}: {
  setId: string | number
  children: ReactNode
}) {
  const name = setCoverTransitionName(setId)
  return (
    <span
      className="set-cover-frame"
      data-set-cover={name}
      style={{ viewTransitionName: 'none' } as CSSProperties}
    >
      {children}
    </span>
  )
}
