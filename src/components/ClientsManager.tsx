'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ActionIcon } from './ActionIcon'
import { PhoneInput } from './PhoneInput'
import { DisclosureChevron } from './DisclosureChevron'
import { EmptyState } from './EmptyState'
import { SearchField } from './SearchField'
import { DelayedLoading } from './DelayedLoading'
import { ClientListSkeleton, FetchErrorState, SkeletonScreen } from './Skeleton'
import { ClientBudBloom } from './ClientBudBloom'
import { SetMedia } from './SetMedia'
import { StudioDisclosure } from './StudioDisclosure'
import { usePresence } from './usePresence'
import { useToast } from './ToastProvider'
import { formatPhoneDisplay, formatPhoneInput, hasWelcomeInviteContact, WELCOME_INVITE_CONTACT_HINT } from '@/lib/phone'
import { resolveListViewState } from '@/lib/list-view-state'
import { clientInviteStatusLabel } from '@/lib/invite-status'
import { referredCountLabel } from '@/lib/referral-share'
import { composeFullName, getFullName, nameFormDefaults } from '@/lib/names'
import { clientMatchesQuery, copyTextToClipboard } from '@/lib/studio-client-search'
import { studioClientHistoryHref } from '@/lib/studio-appointments-ui'
import {
  emptyClientNailHistory,
  formatClientNailHistorySummary,
  type ClientNailHistory,
} from '@/lib/studio-client-history'
import {
  saveChangesDisabled,
  studioClientEditSnapshot,
  studioSnapshotsAreDirty,
  type StudioClientEditDraft,
} from '@/lib/studio-edit-dirty'
import '@/app/(frontend)/studio-track-c.css'

export type ClientRow = {
  id: number
  firstName?: string | null
  lastName?: string | null
  displayName: string
  email?: string | null
  phone?: string | null
  smsOptIn?: boolean | null
  inviteAcceptedAt?: string | null
  accountEnabled?: boolean | null
  welcomeSentAt?: string | null
  firstSignedInAt?: string | null
  lastLoginAt?: string | null
  updatedAt?: string | null
  createdAt?: string | null
  isStudioAdmin?: boolean | null
  referredByName?: string | null
  referredCount?: number | null
  nailHistory?: ClientNailHistory | null
}

export function ClientsManager({
  clients,
  loaded = true,
  loadError = null,
}: {
  clients: ClientRow[]
  loaded?: boolean
  loadError?: string | null
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const [loginUrl, setLoginUrl] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [moreOpenId, setMoreOpenId] = useState<number | null>(null)
  const [emailOpen, setEmailOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(!clients.length)
  const { mounted: addMounted } = usePresence(addOpen)
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [savingEditId, setSavingEditId] = useState<number | null>(null)
  const [sendingId, setSendingId] = useState<number | null>(null)
  const [copyingId, setCopyingId] = useState<number | null>(null)
  const [copiedId, setCopiedId] = useState<number | null>(null)

  const visibleClients = useMemo(
    () => clients.filter((client) => clientMatchesQuery(client, query)),
    [clients, query],
  )
  const view = resolveListViewState({ loaded, error: loadError, count: clients.length })

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const formEl = event.currentTarget
    const form = new FormData(formEl)
    const firstName = String(form.get('firstName') || '').trim()
    const lastName = String(form.get('lastName') || '').trim()
    const displayName = composeFullName(firstName, lastName)
    const phone = String(form.get('phone') || '').trim()
    const email = emailOpen ? String(form.get('email') || '').trim() : ''
    if (!firstName) {
      setError('First name is required.')
      setMessage('')
      return
    }
    if (!phone && !email) {
      setError('Add a phone number, or open email if this client has no phone.')
      setMessage('')
      return
    }
    setSaving(true)
    setError('')
    const response = await fetch('/api/studio/clients', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName,
        lastName,
        displayName,
        phone,
        email,
        smsOptIn: form.get('smsOptIn') === 'on',
        sendSms: false,
      }),
    })
    const data = await response.json()
    setSaving(false)
    if (!response.ok) {
      setError(data.error || 'Could not add client.')
      return
    }
    setLoginUrl('')
    setMessage('Client added. Enable and send a welcome invite when you are ready.')
    showToast(`Client added · ${displayName}`)
    formEl.reset()
    setEmailOpen(false)
    setAddOpen(false)
    router.refresh()
  }

  async function sendWelcomeInvite(id: number, name: string, canSendWelcome: boolean) {
    if (sendingId != null || !canSendWelcome) return
    setSendingId(id)
    setError('')
    const response = await fetch(`/api/studio/clients/${id}/welcome`, {
      method: 'POST',
      credentials: 'include',
    })
    const data = await response.json()
    setSendingId(null)
    if (!response.ok) {
      setError(data.error || 'Could not send the welcome invite.')
      return
    }
    setLoginUrl(data.welcomeMessage || '')
    const sent =
      data.channel === 'sms'
        ? `Welcome text sent to ${name}`
        : data.channel === 'email'
          ? `Welcome email sent to ${name}`
          : `Account enabled for ${name}`
    setMessage(data.note || sent)
    showToast(sent)
    router.refresh()
  }

  async function copyLoginLink(id: number) {
    if (copyingId != null) return
    setCopyingId(id)
    setError('')
    const response = await fetch(`/api/studio/clients/${id}/invite`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sendSms: false }),
    })
    const data = await response.json()
    if (!response.ok) {
      setCopyingId(null)
      setError(data.error || 'Could not copy the login link.')
      return
    }
    const inviteUrl = String(data.inviteUrl || '')
    const copied = await copyTextToClipboard(inviteUrl)
    setCopyingId(null)
    if (copied) {
      setLoginUrl('')
      setCopiedId(id)
      setMessage('Login link copied.')
      showToast('Login link copied.')
      return
    }
    setLoginUrl(inviteUrl)
    setMessage('Copy this login link.')
  }

  return (
    <div className="stack">
      <div className="studio-list-toolbar">
        <SearchField
          id="client-search"
          label="Search clients"
          placeholder="Search name, phone, or email..."
          value={query}
          inputClassName="client-search"
          onChange={(event) => setQuery(event.target.value)}
        />
        <button
          className={`btn studio-create-cta disclosure-toggle${addOpen ? ' btn-ghost is-open' : ' btn-primary'}`}
          type="button"
          aria-expanded={addOpen}
          aria-controls="studio-add-client"
          onClick={() => setAddOpen((open) => !open)}
        >
          {addOpen ? 'Hide add client' : '+ Add client'}
          <DisclosureChevron />
        </button>
      </div>

      {addMounted ? (
      <StudioDisclosure open={addOpen}>
        <form id="studio-add-client" className="panel stack" onSubmit={onCreate}>
          <h2>Add client</h2>
          <div className="name-fields">
            <div className="field">
              <label htmlFor="firstName">First name</label>
              <input id="firstName" name="firstName" autoComplete="given-name" enterKeyHint="next" required />
            </div>
            <div className="field">
              <label htmlFor="lastName">Last name</label>
              <input id="lastName" name="lastName" autoComplete="family-name" enterKeyHint="next" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="phone">Phone number</label>
            <PhoneInput id="phone" name="phone" autoComplete="tel" enterKeyHint="done" />
          </div>
          {emailOpen ? (
            <div className="field">
              <label htmlFor="email">Email address</label>
              <input id="email" name="email" type="email" inputMode="email" autoComplete="email" enterKeyHint="done" placeholder="client@example.com" />
              <button className="text-toggle" type="button" onClick={() => setEmailOpen(false)}>
                Hide email
              </button>
            </div>
          ) : (
            <button className="text-toggle" type="button" onClick={() => setEmailOpen(true)}>
              No phone? Add email instead
            </button>
          )}
          <label>
            <input type="checkbox" name="smsOptIn" defaultChecked /> SMS opt-in
          </label>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save client'}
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
      {loginUrl ? (
        <div className="panel stack">
          <p className="meta">Welcome message / login link</p>
          <input readOnly value={loginUrl} aria-label="Welcome message or login link" />
          <button
            className="btn btn-ghost"
            type="button"
            onClick={async () => {
              const copied = await copyTextToClipboard(loginUrl)
              if (copied) {
                setMessage('Login link copied.')
                showToast('Login link copied.')
              }
            }}
          >
            Copy message
          </button>
        </div>
      ) : null}

      {view === 'loading' ? (
        <DelayedLoading active>
          <SkeletonScreen label="Loading clients">
            <ClientListSkeleton />
          </SkeletonScreen>
        </DelayedLoading>
      ) : null}
      {view === 'error' ? (
        <FetchErrorState
          title="Could not load clients"
          body={loadError || 'Give it another try in a moment.'}
        />
      ) : null}
      {view === 'empty' ? (
        <EmptyState title="No clients yet" body="Add a client with a phone number to send the first invite." />
      ) : null}
      {view === 'ready' && !visibleClients.length ? (
        <EmptyState title="No matching clients" body="Try a different name, phone number, or email." />
      ) : null}
      <div className="stack client-list">
        {visibleClients.map((client) => {
          const nailHistory = client.nailHistory || emptyClientNailHistory()
          const clientName = getFullName(client) || client.displayName
          const canSendWelcome = hasWelcomeInviteContact(client)
          const contactHintId = `welcome-contact-hint-${client.id}`
          const historyHref = studioClientHistoryHref(client.id) || `/studio/clients/${client.id}`
          const overflowHref =
            nailHistory.recentSets[0] != null
              ? `/studio/sets?clientId=${client.id}`
              : historyHref
          return (
          <article className="panel stack client-card" key={client.id}>
            <Link
              className="client-card-hit"
              href={historyHref}
              aria-label={`Open history for ${clientName}`}
            />
            <h2 className="client-name-heading">
              <Link className="client-history-link" href={historyHref}>
                {clientName}
              </Link>
              <ClientBudBloom clientId={client.id} createdAt={client.createdAt} />
              {client.isStudioAdmin ? <span className="status-badge admin-client-badge">Admin</span> : null}
            </h2>
            <div className="client-contact">
              <p className="meta">{formatPhoneDisplay(client.phone) || 'No phone'}</p>
              {client.email ? <p className="meta">{client.email}</p> : null}
              <p className="meta">SMS {client.smsOptIn ? 'opted in' : 'off'}</p>
            </div>
            <p className="client-history-summary">{formatClientNailHistorySummary(nailHistory)}</p>
            {nailHistory.recentSets.length ? (
              <div className="client-set-thumbs" aria-label={`${clientName} recent sets`}>
                {nailHistory.recentSets.map((set) => (
                  <Link
                    key={set.id}
                    className="client-set-thumb"
                    href={`/studio/sets/${set.id}`}
                    aria-label={`Open ${set.title}`}
                  >
                    <SetMedia
                      media={{
                        url: set.thumbnailUrl,
                        mimeType: set.thumbnailMimeType,
                        blurDataURL: set.thumbnailBlurDataURL,
                        dominantColor: set.thumbnailDominantColor,
                      }}
                      alt=""
                      compactBadge
                      display="thumb"
                      loading="lazy"
                    />
                  </Link>
                ))}
                {nailHistory.remainingCount > 0 ? (
                  <Link
                    className="client-set-more"
                    href={overflowHref}
                    aria-label={`${nailHistory.remainingCount} more sets for ${clientName}`}
                  >
                    +{nailHistory.remainingCount}
                  </Link>
                ) : null}
              </div>
            ) : null}
            <p className="status-badge">{client.isStudioAdmin ? 'Studio admin' : clientInviteStatusLabel(client)}</p>
            {client.referredByName ? <p className="meta">Referred by {client.referredByName}</p> : null}
            {referredCountLabel(client.referredCount || 0) ? (
              <p className="meta">{referredCountLabel(client.referredCount || 0)}</p>
            ) : null}
            {!client.isStudioAdmin && editingId === client.id ? (
              <ClientEditForm
                key={client.id}
                client={client}
                saving={savingEditId === client.id}
                onCancel={() => setEditingId(null)}
                onSave={async (draft) => {
                  if (savingEditId != null) return
                  setSavingEditId(client.id)
                  setError('')
                  const response = await fetch(`/api/studio/clients/${client.id}`, {
                    method: 'PATCH',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      firstName: draft.firstName,
                      lastName: draft.lastName,
                      phone: draft.phone,
                      email: draft.email,
                      smsOptIn: draft.smsOptIn,
                      updatedAt: client.updatedAt,
                    }),
                  })
                  const data = await response.json()
                  setSavingEditId(null)
                  if (!response.ok) {
                    setError(data.error || 'Could not update client.')
                    if (response.status === 409) router.refresh()
                    return
                  }
                  setEditingId(null)
                  setMessage('Client updated.')
                  showToast(`Client saved · ${clientName}`)
                  router.refresh()
                }}
              />
            ) : null}
            {client.isStudioAdmin ? (
              <div className="client-card-action-row">
                <Link className="btn btn-ghost" href={historyHref}>
                  <ActionIcon name="history" />
                  History
                </Link>
                <Link className="btn btn-ghost" href={`/studio/clients/${client.id}/preview`}>
                  <ActionIcon name="preview" />
                  Preview
                </Link>
              </div>
            ) : (
              <div className="client-card-actions">
                <div className="client-card-action-row">
                  <button
                    className="btn btn-ghost"
                    type="button"
                    aria-label={`Edit ${clientName}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      setEditingId(client.id)
                    }}
                  >
                    <ActionIcon name="edit" />
                    Edit
                  </button>
                  <ClientMoreMenu
                    clientId={client.id}
                    clientName={clientName}
                    open={moreOpenId === client.id}
                    copying={copyingId === client.id}
                    copyDisabled={copyingId != null}
                    onToggle={() =>
                      setMoreOpenId((current) => (current === client.id ? null : client.id))
                    }
                    onCopy={() => copyLoginLink(client.id)}
                  />
                </div>
                <button
                  className="btn btn-secondary client-card-invite"
                  type="button"
                  disabled={sendingId != null || !canSendWelcome}
                  title={canSendWelcome ? undefined : WELCOME_INVITE_CONTACT_HINT}
                  aria-describedby={canSendWelcome ? undefined : contactHintId}
                  onClick={(event) => {
                    event.stopPropagation()
                    void sendWelcomeInvite(client.id, clientName, canSendWelcome)
                  }}
                >
                  {sendingId === client.id
                    ? 'Sending...'
                    : client.welcomeSentAt
                      ? 'Resend invite'
                      : 'Enable & send welcome invite'}
                </button>
                {canSendWelcome ? null : (
                  <p className="meta" id={contactHintId}>
                    {WELCOME_INVITE_CONTACT_HINT}
                  </p>
                )}
                {copiedId === client.id ? (
                  <p className="notice" role="status" aria-live="polite">
                    Login link copied.
                  </p>
                ) : null}
              </div>
            )}
          </article>
          )
        })}
      </div>
    </div>
  )
}

function ClientMoreMenu({
  clientId,
  clientName,
  open,
  copying,
  copyDisabled,
  onToggle,
  onCopy,
}: {
  clientId: number
  clientName: string
  open: boolean
  copying: boolean
  copyDisabled: boolean
  onToggle: () => void
  onCopy: () => void
}) {
  const { mounted } = usePresence(open)
  const menuId = `client-more-menu-${clientId}`

  return (
    <>
      <button
        className={`btn btn-ghost disclosure-toggle client-more-toggle${open ? ' is-open' : ''}`}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`More actions for ${clientName}`}
        onClick={(event) => {
          event.stopPropagation()
          onToggle()
        }}
      >
        More
        <DisclosureChevron />
      </button>
      {mounted ? (
        <div className="client-more-panel">
          <StudioDisclosure open={open}>
            <div id={menuId} className="client-more-menu">
              <button
                className="btn btn-ghost"
                type="button"
                disabled={copyDisabled}
                onClick={(event) => {
                  event.stopPropagation()
                  onCopy()
                }}
              >
                {copying ? 'Copying...' : 'Copy login link'}
              </button>
              <Link
                className="btn btn-ghost"
                href={`/studio/clients/${clientId}/preview`}
                onClick={(event) => event.stopPropagation()}
              >
                <ActionIcon name="preview" />
                Preview as client
              </Link>
            </div>
          </StudioDisclosure>
        </div>
      ) : null}
    </>
  )
}

function clientEditDraftFromRow(client: ClientRow): StudioClientEditDraft {
  const nameDefaults = nameFormDefaults(client)
  return {
    firstName: nameDefaults.firstName,
    lastName: nameDefaults.lastName || '',
    phone: formatPhoneInput(client.phone || ''),
    email: client.email || '',
    smsOptIn: Boolean(client.smsOptIn),
  }
}

function ClientEditForm({
  client,
  saving,
  onCancel,
  onSave,
}: {
  client: ClientRow
  saving: boolean
  onCancel: () => void
  onSave: (draft: StudioClientEditDraft) => Promise<void>
}) {
  const baseline = clientEditDraftFromRow(client)
  const [draft, setDraft] = useState(baseline)
  const dirty = studioSnapshotsAreDirty(studioClientEditSnapshot(baseline), studioClientEditSnapshot(draft))

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault()
        if (saveChangesDisabled(dirty, saving)) return
        void onSave(draft)
      }}
    >
      <div className="name-fields">
        <div className="field">
          <label htmlFor={`edit-first-name-${client.id}`}>First name</label>
          <input
            id={`edit-first-name-${client.id}`}
            name="firstName"
            autoComplete="given-name"
            value={draft.firstName}
            onChange={(event) => setDraft((current) => ({ ...current, firstName: event.target.value }))}
            required
          />
        </div>
        <div className="field">
          <label htmlFor={`edit-last-name-${client.id}`}>Last name</label>
          <input
            id={`edit-last-name-${client.id}`}
            name="lastName"
            autoComplete="family-name"
            value={draft.lastName}
            onChange={(event) => setDraft((current) => ({ ...current, lastName: event.target.value }))}
          />
        </div>
      </div>
      <div className="field">
        <label htmlFor={`edit-phone-${client.id}`}>Phone number</label>
        <PhoneInput
          id={`edit-phone-${client.id}`}
          name="phone"
          autoComplete="tel"
          value={draft.phone}
          onValueChange={(phone) => setDraft((current) => ({ ...current, phone }))}
        />
      </div>
      <div className="field">
        <label htmlFor={`edit-email-${client.id}`}>Email address</label>
        <input
          id={`edit-email-${client.id}`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={draft.email}
          onChange={(event) => setDraft((current) => ({ ...current, email: event.target.value }))}
        />
      </div>
      <label>
        <input
          type="checkbox"
          name="smsOptIn"
          checked={draft.smsOptIn}
          onChange={(event) => setDraft((current) => ({ ...current, smsOptIn: event.target.checked }))}
        />{' '}
        SMS opt-in
      </label>
      <div className="chip-row">
        <button className="btn btn-primary" type="submit" disabled={saveChangesDisabled(dirty, saving)}>
          {saving ? 'Saving...' : 'Save changes'}
        </button>
        <button className="btn btn-ghost" type="button" disabled={saving} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
