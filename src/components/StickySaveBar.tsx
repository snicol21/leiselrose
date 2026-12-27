'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { saveChangesDisabled } from '@/lib/studio-edit-dirty'
import { usePresence } from './usePresence'
import styles from './StudioSetUx.module.css'

const PIN_QUERY = '(max-width: 768px), (display-mode: standalone)'

function subscribePin(onStoreChange: () => void) {
  const media = window.matchMedia(PIN_QUERY)
  media.addEventListener('change', onStoreChange)
  return () => media.removeEventListener('change', onStoreChange)
}

function getPinSnapshot() {
  return window.matchMedia(PIN_QUERY).matches
}

function getServerPinSnapshot() {
  return false
}

export function StickySaveBar({
  dirty,
  pending,
  formId,
  onDiscard,
  saveLabel = 'Save changes',
}: {
  dirty: boolean
  pending: boolean
  formId: string
  onDiscard: () => void
  saveLabel?: string
}) {
  const pinToShell = useSyncExternalStore(subscribePin, getPinSnapshot, getServerPinSnapshot)
  const { mounted, exiting } = usePresence(dirty)

  useEffect(() => {
    if (!dirty) return

    const reveal = (node: EventTarget | null) => {
      if (!(node instanceof HTMLElement)) return
      if (node.closest('.sticky-save')) return
      if (!node.matches('input, select, textarea')) return
      node.scrollIntoView({ block: 'center', inline: 'nearest' })
    }

    const frame = window.requestAnimationFrame(() => reveal(document.activeElement))
    const onFocus = (event: FocusEvent) => reveal(event.target)
    document.addEventListener('focusin', onFocus)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('focusin', onFocus)
    }
  }, [dirty, pinToShell])

  if (!mounted) return null

  const bar = (
    <div
      className={`${styles.stickySave} sticky-save${exiting ? ` ${styles.stickySaveLeaving}` : ''}`}
      role="region"
      aria-label="Unsaved changes"
      aria-hidden={exiting || undefined}
      inert={exiting || undefined}
    >
      <p className={styles.stickySaveStatus}>
        <span className={styles.stickySaveDot} aria-hidden="true" />
        Unsaved changes
      </p>
      <div className={styles.stickySaveActions}>
        <button className="btn btn-ghost" type="button" disabled={pending} onClick={onDiscard}>
          Discard
        </button>
        <button className="btn btn-primary" type="submit" form={formId} disabled={saveChangesDisabled(dirty, pending)}>
          {pending ? 'Saving...' : saveLabel}
        </button>
      </div>
    </div>
  )

  const shell = document.querySelector('.site-shell')
  if (shell) return createPortal(bar, shell)
  return bar
}
