'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { DisclosureChevron } from './DisclosureChevron'
import { demoteConfirmMessage, promoteConfirmMessage } from '@/lib/role-confirm'

export function RoleSettings({
  userId,
  displayName,
  action,
  redirectTo,
}: {
  userId: number
  displayName: string
  action: 'promote' | 'demote'
  redirectTo?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')

  const confirmCopy =
    action === 'promote' ? promoteConfirmMessage(displayName) : demoteConfirmMessage(displayName)
  const triggerLabel = action === 'promote' ? 'Promote to admin' : 'Demote to client'

  async function applyRole() {
    setPending(true)
    setMessage('')
    const response = await fetch('/api/studio/admins', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, role: action === 'promote' ? 'admin' : 'client' }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setMessage(data.error || 'Could not update role.')
      return
    }
    setConfirming(false)
    setOpen(false)
    if (redirectTo) {
      router.push(redirectTo)
      router.refresh()
      return
    }
    router.refresh()
  }

  return (
    <div className={`role-settings${open ? ' is-open' : ''}`}>
      <button
        className={`role-settings-toggle disclosure-toggle${open ? ' is-open' : ''}`}
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value)
          setConfirming(false)
          setMessage('')
        }}
      >
        Manage role
        <DisclosureChevron />
      </button>
      <div className="role-settings-panel" aria-hidden={!open} inert={!open ? true : undefined}>
        <div className="role-settings-panel-inner">
        <div className="role-settings-panel-body">
        <p className="meta">
          {action === 'promote'
            ? 'Studio admin access is rare. Confirm before changing this client’s role.'
            : 'Demoting removes studio access. Confirm before changing this admin’s role.'}
        </p>
        {confirming ? (
          <div className="stack">
            <p className="notice" role="status" aria-live="polite">
              {confirmCopy}
            </p>
            <div className="chip-row">
              <button
                className={`btn ${action === 'demote' ? 'btn-danger' : 'btn-primary'}`}
                type="button"
                disabled={pending}
                onClick={() => void applyRole()}
              >
                {pending ? 'Updating...' : 'Confirm'}
              </button>
              <button
                className="btn btn-ghost"
                type="button"
                disabled={pending}
                onClick={() => setConfirming(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button className="btn btn-ghost" type="button" onClick={() => setConfirming(true)}>
            {triggerLabel}
          </button>
        )}
        {message ? <p className="error">{message}</p> : null}
        </div>
        </div>
      </div>
    </div>
  )
}
