export const STUDIO_ACTIVITY_SEEN_EVENT = 'studio-activity-seen'

export type StudioActivitySeenDetail = {
  lastActivitySeenAt?: string | null
  unreadCount: number
}

export function notifyStudioActivitySeen(detail: StudioActivitySeenDetail) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent(STUDIO_ACTIVITY_SEEN_EVENT, {
      detail,
    }),
  )
}
