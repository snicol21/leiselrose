'use client'

import Link from 'next/link'
import { useState } from 'react'
import { StudioActivityList } from '@/components/StudioActivityList'
import { useToast } from '@/components/ToastProvider'
import { notifyStudioActivitySeen } from '@/lib/studio-activity-events'
import {
  applyStudioActivitySeen,
  type StudioActivityPage,
} from '@/lib/studio-activity-feed'

export function StudioActivityFeed({ initial }: { initial: StudioActivityPage }) {
  const { showToast } = useToast()
  const [feed, setFeed] = useState(initial)
  const [marking, setMarking] = useState(false)

  async function markAllRead() {
    if (marking || feed.unreadCount < 1) return
    setMarking(true)
    try {
      const response = await fetch('/api/studio/activity/seen', { method: 'POST' })
      const body = (await response.json().catch(() => ({}))) as {
        lastActivitySeenAt?: string
        error?: string
      }
      if (!response.ok || !body.lastActivitySeenAt) {
        showToast(body.error || 'Could not mark activity read. Try again.')
        return
      }
      setFeed((current) => applyStudioActivitySeen(current, body.lastActivitySeenAt as string))
      notifyStudioActivitySeen(body.lastActivitySeenAt)
      showToast('All activity marked read.')
    } catch {
      showToast('Could not mark activity read. Try again.')
    } finally {
      setMarking(false)
    }
  }

  return (
    <section className="panel stack studio-activity">
      <div className="activity-card-head">
        <div>
          <p className="kicker">Studio activity</p>
          <div className="activity-title-row">
            <h2>Recent Studio Activity</h2>
            {feed.unreadCount > 0 ? (
              <span className="status-badge activity-unread-pill">{feed.unreadCount} new</span>
            ) : null}
          </div>
          <p className="meta">Invites, first sign-ins, reminder texts, appointments, and saved sets.</p>
        </div>
        <div className="activity-card-actions">
          {feed.unreadCount > 0 ? (
            <button className="btn btn-ghost" type="button" onClick={markAllRead} disabled={marking}>
              {marking ? 'Saving...' : 'Mark all read'}
            </button>
          ) : null}
          <Link className="btn btn-ghost" href="/studio/activity">
            View all activity
          </Link>
        </div>
      </div>
      <StudioActivityList items={feed.items} loaded />
    </section>
  )
}
