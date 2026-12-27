'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ActionIcon } from './ActionIcon'
import { useDialogFocus } from './useDialogFocus'
import { usePresence } from './usePresence'
import { presenceClassName } from '@/lib/surface-transition'
import { downloadBlob, renderShareCard, type ShareCardKind } from '@/lib/share-card'
import { publicShareUrl, shareFileName } from '@/lib/share'

export type ShareNailsPayload = {
  title: string
  text?: string
  path: string
  photoUrl?: string | null
}

function canShareFiles(file: File) {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  )
}

export function ShareNailsSheet({
  open,
  payload,
  onClose,
}: {
  open: boolean
  payload: ShareNailsPayload
  onClose: () => void
}) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState<ShareCardKind | 'share' | null>(null)
  const [preview, setPreview] = useState<{ kind: ShareCardKind; url: string } | null>(null)
  const [error, setError] = useState('')
  const [manualCopy, setManualCopy] = useState(false)
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  const { mounted, exiting } = usePresence(open)

  useDialogFocus(open, closeRef, panelRef)

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  useEffect(() => {
    return () => {
      if (preview?.url) URL.revokeObjectURL(preview.url)
    }
  }, [preview])

  if (!mounted || typeof document === 'undefined') return null

  const shareUrl = publicShareUrl(payload.path, window.location.origin)
  const shareText = payload.text || `${payload.title} by Leisel Rose`

  async function shareNative() {
    setBusy('share')
    setError('')
    try {
      await navigator.share({
        title: payload.title,
        text: shareText,
        url: shareUrl,
      })
    } catch (shareError) {
      if (!(shareError instanceof DOMException && shareError.name === 'AbortError')) {
        await copyLink()
      }
    } finally {
      setBusy(null)
    }
  }

  async function copyLink() {
    setError('')
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setManualCopy(true)
      setError('Could not copy automatically. Select the link below and copy it.')
    }
  }

  async function downloadCard(kind: ShareCardKind) {
    setBusy(kind)
    setError('')
    try {
      const blob = await renderShareCard({
        title: payload.title,
        photoUrl: payload.photoUrl,
        kind,
      })
      const url = URL.createObjectURL(blob)
      setPreview((current) => {
        if (current?.url) URL.revokeObjectURL(current.url)
        return { kind, url }
      })
      const filename = shareFileName(payload.title, kind)
      const file = new File([blob], filename, { type: blob.type || 'image/png' })
      if (canShareFiles(file)) {
        try {
          await navigator.share({
            files: [file],
            title: payload.title,
            text: shareText,
          })
          return
        } catch (shareError) {
          if (shareError instanceof DOMException && shareError.name === 'AbortError') {
            return
          }
        }
      }
      downloadBlob(blob, filename)
    } catch {
      setError('Could not make that card. Try again in a moment.')
    } finally {
      setBusy(null)
    }
  }

  return createPortal(
    <div className={presenceClassName('share-sheet', open, exiting)} role="presentation" inert={exiting || undefined}>
      <button className="share-sheet-backdrop" type="button" aria-label="Close share sheet" onClick={onClose} />
      <div ref={panelRef} className="share-sheet-panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="share-sheet-head">
          <div>
            <p className="kicker">Leisel Rose</p>
            <h2 id={titleId}>Share nails</h2>
            <p className="meta">{payload.title}</p>
          </div>
          <button ref={closeRef} className="btn btn-ghost" type="button" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="share-sheet-actions">
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => void (canNativeShare ? shareNative() : copyLink())}
            disabled={busy === 'share'}
          >
            <ActionIcon name="share" />
            Share nails
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => void copyLink()}>
            {copied ? 'Link copied' : 'Copy link'}
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => void downloadCard('story')}
            disabled={busy === 'story'}
          >
            {busy === 'story' ? 'Making story card...' : 'Download story card'}
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => void downloadCard('post')}
            disabled={busy === 'post'}
          >
            {busy === 'post' ? 'Making post card...' : 'Download post card'}
          </button>
        </div>

        {preview ? (
          <figure className="share-sheet-preview">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.url} alt={`${payload.title} ${preview.kind} card`} />
            <figcaption className="meta">
              {preview.kind === 'story'
                ? 'Story card 9:16, ready for Stories, TikTok, and Snapchat.'
                : 'Post card 1:1, ready for Feed, Pinterest, and texts.'}
            </figcaption>
          </figure>
        ) : null}

        {manualCopy ? (
          <div className="field">
            <label htmlFor="share-sheet-link">Set link</label>
            <input id="share-sheet-link" readOnly value={shareUrl} />
          </div>
        ) : null}
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="share-sheet-help">
          <h3>How to share</h3>
          <p>Texts and iMessage: tap Share nails or Copy link and paste it into any text to send a Leisel Rose preview card.</p>
          <p>Instagram, TikTok, and Snapchat: save the story card, then pick it from your camera roll when posting.</p>
          <p>Pinterest or Feed: save the post card, or paste the set link.</p>
        </div>
      </div>
    </div>,
    document.body,
  )
}
