'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { DisclosureChevron } from './DisclosureChevron'
import { PhoneInput } from './PhoneInput'
import { RoleSettings } from './RoleSettings'
import { DelayedLoading } from './DelayedLoading'
import { ClientListSkeleton, FetchErrorState, SkeletonScreen } from './Skeleton'
import { StudioDisclosure } from './StudioDisclosure'
import { usePresence } from './usePresence'
import { useToast } from './ToastProvider'
import { formatPhoneDisplay } from '@/lib/phone'
import { resolveListViewState } from '@/lib/list-view-state'
import '@/app/(frontend)/studio-track-c.css'

export type TeamRow = {
  id: number
  displayName: string
  phone?: string | null
  email?: string | null
  role: 'admin' | 'co_admin' | 'client'
  alsoClient?: boolean | null
}

const ALSO_CLIENT_HINT = 'Shows this admin in client pickers so sets and appointments can be linked to them.'

function AlsoClientToggle({
  id,
  checked,
  disabled,
  onChange,
}: {
  id: string
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
}) {
  const hintId = `${id}-hint`
  return (
    <div className="also-client-toggle">
      <label htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-describedby={hintId}
          onChange={(event) => onChange(event.target.checked)}
        />
        Include as client
      </label>
      <p className="meta" id={hintId}>
        {ALSO_CLIENT_HINT}
      </p>
    </div>
  )
}

export function AdminsManager({
  users,
  currentUserId,
  loaded = true,
  loadError = null,
}: {
  users: TeamRow[]
  currentUserId: number
  loaded?: boolean
  loadError?: string | null
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const { mounted: addMounted } = usePresence(addOpen)
  const [createAlsoClient, setCreateAlsoClient] = useState(false)
  const [pendingAlsoClientId, setPendingAlsoClientId] = useState<number | null>(null)
  const [alsoClientById, setAlsoClientById] = useState<Record<number, boolean>>({})

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const formEl = event.currentTarget
    const form = new FormData(formEl)
    setSaving(true)
    setError('')
    const response = await fetch('/api/studio/admins', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: form.get('displayName'),
        phone: form.get('phone'),
        email: form.get('email'),
        alsoClient: createAlsoClient,
      }),
    })
    const data = await response.json()
    setSaving(false)
    if (!response.ok) {
      setError(data.error || 'Could not add admin.')
      setMessage('')
      return
    }
    setMessage('Admin added. They can sign in with a texted code.')
    showToast(createAlsoClient ? 'Admin added and included as a client.' : 'Admin added.')
    formEl.reset()
    setCreateAlsoClient(false)
    setAddOpen(false)
    router.refresh()
  }

  async function onToggleAlsoClient(user: TeamRow, next: boolean) {
    if (pendingAlsoClientId != null) return
    setPendingAlsoClientId(user.id)
    setError('')
    setAlsoClientById((current) => ({ ...current, [user.id]: next }))
    const response = await fetch('/api/studio/admins', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, alsoClient: next }),
    })
    const data = await response.json().catch(() => ({}))
    setPendingAlsoClientId(null)
    if (!response.ok) {
      setAlsoClientById((current) => ({ ...current, [user.id]: !next }))
      setError(data.error || 'Could not update Include as client.')
      setMessage('')
      return
    }
    const saved = data.alsoClient === true
    setAlsoClientById((current) => ({ ...current, [user.id]: saved }))
    const notice = saved
      ? `${user.displayName} is included as a client.`
      : `${user.displayName} is admin-only again.`
    setMessage(notice)
    showToast(notice)
    router.refresh()
  }

  const staff = users.filter((user) => user.role === 'admin' || user.role === 'co_admin')
  const view = resolveListViewState({ loaded, error: loadError, count: staff.length })

  return (
    <div className="stack">
      <div className="studio-list-toolbar">
        <button
          className={`btn studio-create-cta disclosure-toggle${addOpen ? ' btn-ghost is-open' : ' btn-primary'}`}
          type="button"
          aria-expanded={addOpen}
          aria-controls="studio-add-admin"
          onClick={() => setAddOpen((open) => !open)}
        >
          {addOpen ? 'Hide add admin' : '+ Add admin'}
          <DisclosureChevron />
        </button>
      </div>
      {addMounted ? (
      <StudioDisclosure open={addOpen}>
        <form id="studio-add-admin" className="panel stack" onSubmit={onCreate}>
          <h2>Add admin</h2>
          <div className="field">
            <label htmlFor="displayName">Name</label>
            <input id="displayName" name="displayName" autoComplete="name" enterKeyHint="next" required />
          </div>
          <p className="meta">Add a phone number, an email address, or both.</p>
          <div className="field">
            <label htmlFor="phone">Phone number</label>
            <PhoneInput id="phone" name="phone" autoComplete="tel" enterKeyHint="next" />
          </div>
          <div className="field">
            <label htmlFor="email">Email address</label>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" enterKeyHint="done" />
          </div>
          <AlsoClientToggle
            id="create-also-client"
            checked={createAlsoClient}
            disabled={saving}
            onChange={setCreateAlsoClient}
          />
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save admin'}
          </button>
        </form>
      </StudioDisclosure>
      ) : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="notice" role="status" aria-live="polite">
          {message}
        </p>
      ) : null}

      <section className="stack">
        <h2>Admins</h2>
        {view === 'loading' ? (
          <DelayedLoading active>
            <SkeletonScreen label="Loading admins">
              <ClientListSkeleton count={2} />
            </SkeletonScreen>
          </DelayedLoading>
        ) : null}
        {view === 'error' ? (
          <FetchErrorState title="Could not load admins" body={loadError || 'Give it another try in a moment.'} />
        ) : null}
        {view === 'empty' ? <p className="meta">No studio admins yet.</p> : null}
        {view === 'ready' ? staff.map((user) => {
          const checked = alsoClientById[user.id] ?? user.alsoClient === true
          const pending = pendingAlsoClientId === user.id
          return (
            <article className="panel stack" key={user.id}>
              <h3>{user.displayName}</h3>
              <p className="meta">
                {formatPhoneDisplay(user.phone) || 'No phone'} · {user.role === 'co_admin' ? 'Admin' : 'Admin'}
              </p>
              <AlsoClientToggle
                id={`also-client-${user.id}`}
                checked={checked}
                disabled={pendingAlsoClientId != null}
                onChange={(next) => void onToggleAlsoClient(user, next)}
              />
              {pending ? (
                <p className="meta" role="status" aria-live="polite">
                  Saving Include as client...
                </p>
              ) : null}
              {user.id === currentUserId ? (
                <p className="meta">This is you. You cannot demote yourself.</p>
              ) : (
                <RoleSettings userId={user.id} displayName={user.displayName} action="demote" />
              )}
            </article>
          )
        }) : null}
      </section>
    </div>
  )
}
