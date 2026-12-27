'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PhotoFramingModal } from './PhotoFramingModal'
import { SetMedia } from './SetMedia'
import styles from './SetPhotoGrid.module.css'
import { MEDIA_FILE_ACCEPT, validateStudioMediaFiles, type MediaLike } from '@/lib/media'
import type { PhotoFraming, PhotoFramingLike } from '@/lib/photo-framing'
import { moveItem, reorderVisualIndex, slotIndexAtPoint } from '@/lib/reorder-list'

export type SetPhotoGridItem = {
  id: string
  media: MediaLike &
    PhotoFramingLike & {
      alt?: string | null
    }
}

type SlotRect = { left: number; right: number; top: number; bottom: number }

type DragSession = {
  id: string
  pointerId: number
  startX: number
  startY: number
  fromIndex: number
  hoverIndex: number
}

const DROP_MS = 180

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function readSlotRects(nodes: Array<HTMLElement | null>): SlotRect[] {
  return nodes.map((node) => {
    const rect = node?.getBoundingClientRect()
    return {
      left: rect?.left ?? 0,
      right: rect?.right ?? 0,
      top: rect?.top ?? 0,
      bottom: rect?.bottom ?? 0,
    }
  })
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
  const tileRefs = useRef(new Map<string, HTMLElement>())
  const slotRects = useRef<SlotRect[]>([])
  const dragRef = useRef<DragSession | null>(null)
  const dropTimer = useRef<number | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null)
  const [framingId, setFramingId] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (dropTimer.current != null) window.clearTimeout(dropTimer.current)
    }
  }, [])

  useLayoutEffect(() => {
    if (draggingId) return
    for (const node of tileRefs.current.values()) {
      node.style.transition = ''
      node.style.transform = ''
      node.style.zIndex = ''
    }
  }, [draggingId, items])

  useEffect(() => {
    if (!draggingId) return
    const preventScroll = (event: TouchEvent) => {
      event.preventDefault()
    }
    document.addEventListener('touchmove', preventScroll, { passive: false })
    document.documentElement.classList.add('is-photo-reordering')
    return () => {
      document.removeEventListener('touchmove', preventScroll)
      document.documentElement.classList.remove('is-photo-reordering')
    }
  }, [draggingId])

  function tileNode(id: string) {
    return tileRefs.current.get(id) ?? null
  }

  function applyDragTransforms(session: DragSession, clientX: number, clientY: number) {
    const dx = clientX - session.startX
    const dy = clientY - session.startY
    items.forEach((item, index) => {
      const node = tileNode(item.id)
      if (!node) return
      if (item.id === session.id) {
        node.style.transition = 'none'
        node.style.zIndex = '6'
        node.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.04)`
        return
      }
      const from = slotRects.current[index]
      const to = slotRects.current[reorderVisualIndex(index, session.fromIndex, session.hoverIndex)]
      if (!from || !to) return
      const tx = to.left - from.left
      const ty = to.top - from.top
      node.style.transform = `translate3d(${tx}px, ${ty}px, 0)`
    })
  }

  function commitOrder(next: SetPhotoGridItem[]) {
    const nextIds = next.map((item) => item.id)
    const currentIds = items.map((item) => item.id)
    if (nextIds.join('|') !== currentIds.join('|')) onReorder(nextIds)
  }

  function endDrag(commit: boolean) {
    const session = dragRef.current
    dragRef.current = null
    if (!session) return

    const finish = () => {
      dropTimer.current = null
      if (commit) commitOrder(moveItem(items, session.fromIndex, session.hoverIndex))
      setDraggingId(null)
      setHoverIndex(null)
    }

    const dragged = tileNode(session.id)
    const from = slotRects.current[session.fromIndex]
    const to = slotRects.current[session.hoverIndex]
    if (!commit || !dragged || !from || !to || prefersReducedMotion()) {
      finish()
      return
    }

    dragged.style.transition = `transform ${DROP_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
    dragged.style.transform = `translate3d(${to.left - from.left}px, ${to.top - from.top}px, 0) scale(1)`
    dropTimer.current = window.setTimeout(finish, DROP_MS)
  }

  function onHandlePointerDown(event: React.PointerEvent<HTMLButtonElement>, id: string) {
    if (disabled || dragRef.current) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const fromIndex = items.findIndex((item) => item.id === id)
    if (fromIndex < 0) return
    slotRects.current = readSlotRects(items.map((item) => tileNode(item.id)))
    dragRef.current = {
      id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      fromIndex,
      hoverIndex: fromIndex,
    }
    setDraggingId(id)
    setHoverIndex(fromIndex)
    applyDragTransforms(dragRef.current, event.clientX, event.clientY)
  }

  function onHandlePointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    const session = dragRef.current
    if (!session || session.pointerId !== event.pointerId) return
    event.preventDefault()
    const nextHover = slotIndexAtPoint(slotRects.current, event.clientX, event.clientY)
    if (nextHover >= 0 && nextHover !== session.hoverIndex) {
      session.hoverIndex = nextHover
      setHoverIndex(nextHover)
    }
    applyDragTransforms(session, event.clientX, event.clientY)
  }

  function finishDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const session = dragRef.current
    if (!session || session.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    endDrag(event.type !== 'pointercancel')
  }

  function onHandleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    if (disabled) return
    let nextIndex = index
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = index - 1
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = index + 1
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = items.length - 1
    else return
    event.preventDefault()
    if (nextIndex < 0 || nextIndex >= items.length || nextIndex === index) return
    commitOrder(moveItem(items, index, nextIndex))
  }

  function setAsCover(index: number) {
    if (disabled || index <= 0) return
    commitOrder(moveItem(items, index, 0))
  }

  const framingItem = framingId ? items.find((item) => item.id === framingId) : null
  const fromIndex = draggingId ? items.findIndex((item) => item.id === draggingId) : -1

  return (
    <div className={styles.wrap}>
      <div
        className={`${styles.grid}${draggingId ? ` ${styles.gridDragging}` : ''}`}
        role="list"
        aria-label="Set photos"
      >
        {items.map((item, index) => {
          const confirming = confirmRemoveId === item.id
          const visualIndex =
            draggingId && hoverIndex != null && fromIndex >= 0
              ? reorderVisualIndex(index, fromIndex, hoverIndex)
              : index
          const isCover = visualIndex === 0
          return (
            <article
              key={item.id}
              ref={(node) => {
                if (node) tileRefs.current.set(item.id, node)
                else tileRefs.current.delete(item.id)
              }}
              className={[
                styles.tile,
                draggingId === item.id ? styles.dragging : '',
                draggingId && draggingId !== item.id && hoverIndex === index ? styles.dropTarget : '',
              ]
                .filter(Boolean)
                .join(' ')}
              role="listitem"
              data-photo-id={item.id}
            >
              <div className={styles.media}>
                <button
                  className={styles.photoButton}
                  type="button"
                  disabled={disabled || Boolean(draggingId)}
                  aria-label={isCover ? 'Reposition cover photo' : `Reposition photo ${visualIndex + 1}`}
                  onClick={() => setFramingId(item.id)}
                >
                  <SetMedia
                    media={item.media}
                    className={styles.thumb}
                    alt={item.media.alt || `Photo ${index + 1}`}
                    display="thumb"
                    loading="lazy"
                  />
                </button>
                {isCover ? <span className={styles.coverBadge}>Cover</span> : null}
                <button
                  className={styles.handle}
                  type="button"
                  disabled={disabled}
                  aria-label={`Reorder photo ${index + 1}. Use arrow keys to move.`}
                  onPointerDown={(event) => onHandlePointerDown(event, item.id)}
                  onPointerMove={onHandlePointerMove}
                  onPointerUp={finishDrag}
                  onPointerCancel={finishDrag}
                  onLostPointerCapture={finishDrag}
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
              </div>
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
                <div className={styles.actions}>
                  {index === 0 ? null : (
                    <button
                      className={styles.coverAction}
                      type="button"
                      disabled={disabled || Boolean(draggingId)}
                      onClick={() => setAsCover(index)}
                    >
                      Set as cover
                    </button>
                  )}
                  <div className={styles.actionRow}>
                    <button
                      className={styles.action}
                      type="button"
                      disabled={disabled || Boolean(draggingId)}
                      aria-label={`Frame photo ${index + 1}`}
                      onClick={() => setFramingId(item.id)}
                    >
                      Frame
                    </button>
                    <button
                      className={`${styles.action} ${styles.deleteAction}`}
                      type="button"
                      disabled={disabled || Boolean(draggingId)}
                      aria-label={`Delete photo ${index + 1}`}
                      onClick={() => setConfirmRemoveId(item.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </article>
          )
        })}
        <button
          className={styles.addTile}
          type="button"
          disabled={disabled || Boolean(draggingId)}
          onClick={() => fileRef.current?.click()}
        >
          + Add
        </button>
      </div>
      <input
        ref={fileRef}
        id={addInputId}
        className="sr-only"
        type="file"
        accept={MEDIA_FILE_ACCEPT}
        multiple
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const files = [...(event.target.files || [])]
          const mediaError = validateStudioMediaFiles(files)
          const input = event.currentTarget
          input.value = ''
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
