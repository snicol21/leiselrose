import type { ReactNode } from 'react'

export function PickStrip({
  children,
  size = 'default',
}: {
  children: ReactNode
  size?: 'default' | 'compact'
}) {
  return <div className={size === 'compact' ? 'pick-strip pick-strip-compact' : 'pick-strip'}>{children}</div>
}
