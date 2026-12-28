'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDialogFocus } from './useDialogFocus'
import { useOverlayScrollLock } from './useOverlayScrollLock'
import { usePresence } from './usePresence'
import { presenceClassName } from '@/lib/surface-transition'

export function BottomSheet({
  open,
  onClose,
  kicker,
  title,
  subtitle,
  closeLabel,
  children,
}: {
  open: boolean
  onClose: () => void
  kicker: string
  title: string
  subtitle?: string
  closeLabel: string
  children: ReactNode
}) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const { mounted, exiting } = usePresence(open)

  useDialogFocus(open, closeRef, panelRef)
  useOverlayScrollLock(open)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!mounted || typeof document === 'undefined') return null

  return createPortal(
    <div className={presenceClassName('share-sheet', open, exiting)} role="presentation" inert={exiting || undefined}>
      <button className="share-sheet-backdrop" type="button" aria-label={closeLabel} onClick={onClose} />
      <div ref={panelRef} className="share-sheet-panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="share-sheet-head">
          <div>
            <p className="kicker">{kicker}</p>
            <h2 id={titleId}>{title}</h2>
            {subtitle ? <p className="meta">{subtitle}</p> : null}
          </div>
          <button ref={closeRef} className="btn btn-ghost" type="button" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
