'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import { SavedCheckSprout } from '@/components/SavedCheckSprout'
import { formatDateTime } from '@/lib/analytics'
import { isSuccessToastMessage } from '@/lib/rose-draw'

type ToastAction = {
  label: string
  onClick: () => void
}

type ToastOptions = {
  action?: ToastAction
  durationMs?: number
}

type ToastItem = {
  id: number
  message: string
  at: string
  leaving?: boolean
  success?: boolean
  action?: ToastAction
  durationMs?: number
}

type ToastContextValue = {
  showToast: (message: string, options?: ToastOptions) => void
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => undefined,
})

const STORAGE_KEY = 'leiselrose-studio-toast'
const TOAST_MS = 3000
const TOAST_ERROR_MS = 6000
const TOAST_EXIT_MS = 200
const SWIPE_UP_PX = 36
const SWIPE_SIDE_PX = 48

export function persistToast(message: string) {
  if (typeof window === 'undefined') return
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ message, at: new Date().toISOString() }))
}

export function useToast() {
  return useContext(ToastContext)
}

function toastDurationMs(message: string, durationMs?: number) {
  if (typeof durationMs === 'number' && durationMs > 0) return durationMs
  return isSuccessToastMessage(message) ? TOAST_MS : TOAST_ERROR_MS
}

function readPersistedToast(): ToastItem[] {
  if (typeof window === 'undefined') return []
  const raw = sessionStorage.getItem(STORAGE_KEY)
  if (!raw) return []
  sessionStorage.removeItem(STORAGE_KEY)
  try {
    const parsed = JSON.parse(raw) as { message?: string; at?: string }
    if (!parsed.message) return []
    return [{ id: Date.now(), message: parsed.message, at: parsed.at || new Date().toISOString(), success: isSuccessToastMessage(parsed.message) }]
  } catch {
    return []
  }
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function subscribeNoop() {
  return () => undefined
}

function useIsClient() {
  return useSyncExternalStore(subscribeNoop, () => true, () => false)
}

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem
  onDismiss: (id: number) => void
}) {
  const start = useRef<{ x: number; y: number } | null>(null)

  const body = (
    <>
      {toast.success ? <SavedCheckSprout /> : null}
      <span>
        <p>{toast.message}</p>
        <p className="meta">{formatDateTime(toast.at)}</p>
      </span>
    </>
  )

  if (toast.action) {
    return (
      <div
        className={`toast toast-with-action${toast.leaving ? ' is-leaving' : ''}`}
        onPointerDown={(event) => {
          start.current = { x: event.clientX, y: event.clientY }
        }}
        onPointerUp={(event) => {
          const origin = start.current
          start.current = null
          if (!origin) return
          const dx = event.clientX - origin.x
          const dy = event.clientY - origin.y
          if (dy <= -SWIPE_UP_PX || Math.abs(dx) >= SWIPE_SIDE_PX) onDismiss(toast.id)
        }}
      >
        <button className="toast-body" type="button" onClick={() => onDismiss(toast.id)}>
          {body}
        </button>
        <button
          className="btn btn-ghost toast-action"
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            toast.action?.onClick()
            onDismiss(toast.id)
          }}
        >
          {toast.action.label}
        </button>
      </div>
    )
  }

  return (
    <button
      className={`toast${toast.leaving ? ' is-leaving' : ''}`}
      type="button"
      onClick={() => onDismiss(toast.id)}
      onPointerDown={(event) => {
        start.current = { x: event.clientX, y: event.clientY }
      }}
      onPointerUp={(event) => {
        const origin = start.current
        start.current = null
        if (!origin) return
        const dx = event.clientX - origin.x
        const dy = event.clientY - origin.y
        if (dy <= -SWIPE_UP_PX || Math.abs(dx) >= SWIPE_SIDE_PX) onDismiss(toast.id)
      }}
    >
      {body}
    </button>
  )
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timers = useRef(new Map<number, number>())
  const isClient = useIsClient()

  const clearTimer = useCallback((id: number) => {
    const handle = timers.current.get(id)
    if (handle) window.clearTimeout(handle)
    timers.current.delete(id)
  }, [])

  const dismissToast = useCallback((id: number) => {
    clearTimer(id)
    if (prefersReducedMotion()) {
      setToasts((current) => current.filter((toast) => toast.id !== id))
      return
    }
    setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)))
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id))
    }, TOAST_EXIT_MS)
  }, [clearTimer])

  const scheduleDismiss = useCallback((id: number, message: string, durationMs?: number) => {
    clearTimer(id)
    const handle = window.setTimeout(() => dismissToast(id), toastDurationMs(message, durationMs))
    timers.current.set(id, handle)
  }, [clearTimer, dismissToast])

  const showToast = useCallback((message: string, options?: ToastOptions) => {
    const item = {
      id: Date.now() + Math.random(),
      message,
      at: new Date().toISOString(),
      success: isSuccessToastMessage(message),
      action: options?.action,
      durationMs: options?.durationMs,
    }
    setToasts((current) => [...current.slice(-2), item])
    scheduleDismiss(item.id, message, options?.durationMs)
  }, [scheduleDismiss])

  useEffect(() => {
    const persisted = readPersistedToast()
    if (!persisted.length) return
    const frame = window.requestAnimationFrame(() => {
      setToasts((current) => [...persisted, ...current].slice(-3))
    })
    if (persisted[0]) scheduleDismiss(persisted[0].id, persisted[0].message)
    return () => {
      window.cancelAnimationFrame(frame)
    }
  }, [scheduleDismiss])

  useEffect(() => {
    if (!toasts.length) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      for (const toast of toasts) dismissToast(toast.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dismissToast, toasts])

  const value = useMemo(() => ({ showToast }), [showToast])

  const stack = (
    <div className="toast-stack" aria-live="polite" aria-relevant="additions">
      {toasts.map((toast) => (
        <ToastCard toast={toast} onDismiss={dismissToast} key={toast.id} />
      ))}
    </div>
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      {isClient ? createPortal(stack, document.body) : stack}
    </ToastContext.Provider>
  )
}
