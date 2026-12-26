'use client'

import { useEffect, useRef, useState } from 'react'
import { PhotoFramingModal } from './PhotoFramingModal'
import { SetMedia } from './SetMedia'
import styles from './SetPhotoGrid.module.css'
import { MEDIA_FILE_ACCEPT, validateStudioMediaFiles, type MediaLike } from '@/lib/media'
import type { PhotoFraming, PhotoFramingLike } from '@/lib/photo-framing'
import { moveItem } from '@/lib/reorder-list'

export type SetPhotoGridItem = {
  id: string
  media: MediaLike &
    PhotoFramingLike & {
      alt?: string | null
    }
}

export function SetPhotoGrid({
  items,
  disabled = false,
  addInputId,
  onReorder,
  onRemove,
  onAddFiles,
  onSaveFraming,
  onAddError,
}: {
  items: SetPhotoGridItem[]
  disabled?: boolean
  addInputId: string
  onReorder: (nextIds: string[]) => void
  onRemove: (id: string) => void
  onAddFiles: (files: File[]) => void
  onSaveFraming?: (id: string, framing: PhotoFraming) => Promise<boolean> | boolean
  onAddError?: (message: string) => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const orderRef = useRef(items)
  const dragRef = useRef<{ id: string; pointerId: number } | null>(null)
  const [dragOrder, setDragOrder] = useState<SetPhotoGridItem[] | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null)
  const [framingId, setFramingId] = useState<string | null>(null)
  const order = dragOrder ?? items

  useEffect(() => {
    if (!draggingId) return
    const preventScroll = (event: TouchEvent) => {
      event.preventDefault()
    }
    document.addEventListener('touchmove', preventScroll, { passive: false })
    return () => document.removeEventListener('touchmove', preventScroll)
  }, [draggingId])

  function commitOrder(next: SetPhotoGridItem[]) {
    setDragOrder(null)
    const nextIds = next.map((item) => item.id)
    const currentIds = items.map((item) => item.id)
    if (nextIds.join('|') !== currentIds.join('|')) onReorder(nextIds)
  }

  function onHandlePointerDown(event: React.PointerEvent<HTMLButtonElement>, id: string) {
    if (disabled) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { id, pointerId: event.pointerId }
    orderRef.current = items
    setDragOrder(items)
    setDraggingId(id)
    setOverId(id)
  }

  function onHandlePointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const tile = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-photo-id]') as HTMLElement | null
    const targetId = tile?.dataset.photoId
    if (!targetId) return
    setOverId(targetId)
    if (targetId === drag.id) return
    setDragOrder((current) => {
      const source = current ?? items
      const fromIndex = source.findIndex((item) => item.id === drag.id)
      const toIndex = source.findIndex((item) => item.id === targetId)
      const next = moveItem(source, fromIndex, toIndex)
      orderRef.current = next
      return next
    })
  }

  function finishDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    setDraggingId(null)
    setOverId(null)
    commitOrder(orderRef.current)
  }

  function onHandleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    if (disabled) return
    let nextIndex = index
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = index - 1
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = index + 1
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = order.length - 1
    else return
    event.preventDefault()
    if (nextIndex < 0 || nextIndex >= order.length || nextIndex === index) return
    commitOrder(moveItem(order, index, nextIndex))
  }

  const framingItem = framingId ? order.find((item) => item.id === framingId) : null

  return (
    <div className={styles.wrap}>
      <div className={styles.grid} role="list" aria-label="Set photos">
        {order.map((item, index) => {
          const confirming = confirmRemoveId === item.id
          return (
            <article
              key={item.id}
              className={[
                styles.tile,
                draggingId === item.id ? styles.dragging : '',
                overId === item.id && draggingId && draggingId !== item.id ? styles.dropTarget : '',
              ]
                .filter(Boolean)
                .join(' ')}
              role="listitem"
              data-photo-id={item.id}
            >
              <button
                className={styles.photoButton}
                type="button"
                disabled={disabled}
                aria-label={index === 0 ? 'Reposition cover photo' : `Reposition photo ${index + 1}`}
                onClick={() => setFramingId(item.id)}
              >
                <SetMedia media={item.media} className={styles.thumb} alt={item.media.alt || `Photo ${index + 1}`} />
              </button>
              {index === 0 ? <span className={styles.coverBadge}>Cover</span> : null}
              <button
                className={styles.handle}
                type="button"
                disabled={disabled}
                aria-label={`Reorder photo ${index + 1}. Use arrow keys to move.`}
                onPointerDown={(event) => onHandlePointerDown(event, item.id)}
                onPointerMove={onHandlePointerMove}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
                onKeyDown={(event) => onHandleKeyDown(event, index)}
              >
                <span className={styles.grip} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </span>
              </button>
              {confirming ? (
                <div className={styles.confirm}>
                  <p>Remove this photo?</p>
                  <button
                    className={`btn ${styles.danger}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onRemove(item.id)
                      setConfirmRemoveId(null)
                    }}
                  >
                    Confirm
                  </button>
                  <button className="btn btn-ghost" type="button" disabled={disabled} onClick={() => setConfirmRemoveId(null)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  className={styles.remove}
                  type="button"
                  disabled={disabled}
                  aria-label={`Remove photo ${index + 1}`}
                  onClick={() => setConfirmRemoveId(item.id)}
                >
                  ×
                </button>
              )}
            </article>
          )
        })}
        <button
          className={styles.addTile}
          type="button"
          disabled={disabled}
          onClick={() => fileRef.current?.click()}
        >
          + Add
        </button>
      </div>
      <input
        ref={fileRef}
        id={addInputId}
        className={styles.fileInput}
        type="file"
        accept={MEDIA_FILE_ACCEPT}
        multiple
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const files = [...(event.target.files || [])]
          const mediaError = validateStudioMediaFiles(files)
          event.currentTarget.value = ''
          if (mediaError) {
            onAddError?.(mediaError)
            return
          }
          if (files.length) onAddFiles(files)
        }}
      />
      {framingItem ? (
        <PhotoFramingModal
          media={framingItem.media}
          pending={disabled}
          onClose={() => setFramingId(null)}
          onSave={async (framing) => {
            if (!onSaveFraming) return true
            return onSaveFraming(framingItem.id, framing)
          }}
        />
      ) : null}
    </div>
  )
}
