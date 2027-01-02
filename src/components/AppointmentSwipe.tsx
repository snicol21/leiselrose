'use client'

import { useEffect, useRef, useState } from 'react'
import {
  swipeLocksHorizontal,
  swipeOffsetPx,
  swipeShouldCommit,
  swipeShouldOpen,
  swipeStartsOnEdge,
} from '@/lib/studio-quick-action'

export type AppointmentSwipeAction = {
  key: string
  label: string
  tone: 'primary' | 'done'
  onSelect: () => void
}

export function AppointmentSwipe({
  actions,
  children,
}: {
  actions: AppointmentSwipeAction[]
  children: React.ReactNode
}) {
  const trayRef = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number; offset: number } | null>(null)
  const axis = useRef<'x' | 'y' | null>(null)
  const [offset, setOffset] = useState(0)
  const offsetRef = useRef(0)
  const [open, setOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const actionsWidth = Math.max(actions.length, 1) * 92

  function writeOffset(next: number) {
    offsetRef.current = next
    setOffset(next)
  }

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      const root = trayRef.current?.parentElement
      if (root && event.target instanceof Node && root.contains(event.target)) return
      setOpen(false)
      writeOffset(0)
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  if (!actions.length) return children

  function beginSwipe(clientX: number, clientY: number) {
    if (swipeStartsOnEdge(clientX)) return
    start.current = { x: clientX, y: clientY, offset: open ? -actionsWidth : 0 }
    axis.current = null
  }

  function moveSwipe(
    clientX: number,
    clientY: number,
    event: { preventDefault: () => void },
  ) {
    const origin = start.current
    if (!origin) return
    const deltaX = clientX - origin.x
    const deltaY = clientY - origin.y
    if (axis.current == null) {
      const locked = swipeLocksHorizontal(deltaX, deltaY)
      if (locked == null) return
      axis.current = locked ? 'x' : 'y'
      if (locked) setDragging(true)
    }
    if (axis.current !== 'x') return
    event.preventDefault()
    writeOffset(swipeOffsetPx(origin.offset + deltaX, actionsWidth))
  }

  function endSwipe() {
    const origin = start.current
    const locked = axis.current
    start.current = null
    axis.current = null
    setDragging(false)
    if (!origin || locked !== 'x') return
    settle(offsetRef.current)
  }

  function cancelSwipe() {
    start.current = null
    axis.current = null
    setDragging(false)
    writeOffset(open ? -actionsWidth : 0)
  }

  function settle(nextOffset: number) {
    if (swipeShouldCommit(nextOffset, actionsWidth)) {
      const primary = actions[0]
      setOpen(false)
      writeOffset(0)
      primary?.onSelect()
      return
    }
    const shouldOpen = swipeShouldOpen(nextOffset, actionsWidth)
    setOpen(shouldOpen)
    writeOffset(shouldOpen ? -actionsWidth : 0)
  }

  return (
    <div className={`appointment-swipe${open ? ' is-open' : ''}${dragging ? ' is-dragging' : ''}`}>
      <div className="appointment-swipe-actions" ref={trayRef} aria-hidden={!open}>
        {actions.map((action) => (
          <button
            key={action.key}
            className={`btn appointment-swipe-action appointment-swipe-action-${action.tone}`}
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={() => {
              setOpen(false)
              writeOffset(0)
              action.onSelect()
            }}
          >
            {action.label}
          </button>
        ))}
      </div>
      <div
        className="appointment-swipe-front"
        style={{ transform: `translateX(${open && !dragging ? -actionsWidth : offset}px)` }}
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return
          beginSwipe(event.clientX, event.clientY)
        }}
        onPointerMove={(event) => {
          moveSwipe(event.clientX, event.clientY, event)
        }}
        onPointerUp={() => {
          endSwipe()
        }}
        onPointerCancel={() => {
          cancelSwipe()
        }}
        onTouchStart={(event) => {
          const touch = event.changedTouches[0]
          if (!touch) return
          beginSwipe(touch.clientX, touch.clientY)
        }}
        onTouchMove={(event) => {
          const touch = event.changedTouches[0]
          if (!touch) return
          moveSwipe(touch.clientX, touch.clientY, event)
        }}
        onTouchEnd={() => {
          endSwipe()
        }}
      >
        {children}
      </div>
    </div>
  )
}
