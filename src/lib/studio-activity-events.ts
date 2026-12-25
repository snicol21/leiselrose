export const STUDIO_ACTIVITY_SEEN_EVENT = 'studio-activity-seen'

export function notifyStudioActivitySeen(lastActivitySeenAt: string) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent(STUDIO_ACTIVITY_SEEN_EVENT, {
      detail: { lastActivitySeenAt, unreadCount: 0 },
    }),
  )
}
