import type { ReactNode } from 'react'
import { RoseMark } from './Logo'

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state panel">
      <RoseMark className="empty-state-mark" />
      <h3>{title}</h3>
      <p className="meta">{body}</p>
      {action ? <div className="hero-actions">{action}</div> : null}
    </div>
  )
}
