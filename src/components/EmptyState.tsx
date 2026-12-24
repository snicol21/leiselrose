import { RoseMark } from './Logo'

export function EmptyState({
  title,
  body,
}: {
  title: string
  body: string
}) {
  return (
    <div className="empty-state panel">
      <RoseMark className="empty-state-mark" />
      <h3>{title}</h3>
      <p className="meta">{body}</p>
    </div>
  )
}
