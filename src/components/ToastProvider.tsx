'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { SavedCheckSprout } from '@/components/SavedCheckSprout'
import { formatDateTime } from '@/lib/analytics'
import { isSuccessToastMessage } from '@/lib/rose-draw'

type ToastItem = {
  id: number
  message: string
  at: string
  leaving?: boolean
  success?: boolean
}

type ToastContextValue = {
  showToast: (message: string) => void
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => undefined,
})

const STORAGE_KEY = 'leiselrose-studio-toast'
const TOAST_MS = 5200
const TOAST_EXIT_MS = 200

export function persistToast(message: string) {
  if (typeof window === 'undefined') return
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ message, at: new Date().toISOString() }))
}

export function useToast() {
  return useContext(ToastContext)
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

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismissToast = useCallback((id: number) => {
    if (prefersReducedMotion()) {
      setToasts((current) => current.filter((toast) => toast.id !== id))
      return
    }
    setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)))
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id))
    }, TOAST_EXIT_MS)
  }, [])

  const showToast = useCallback((message: string) => {
    const item = { id: Date.now() + Math.random(), message, at: new Date().toISOString(), success: isSuccessToastMessage(message) }
    setToasts((current) => [...current.slice(-2), item])
    window.setTimeout(() => dismissToast(item.id), TOAST_MS)
  }, [dismissToast])

  useEffect(() => {
    const persisted = readPersistedToast()
    if (!persisted.length) return
    const frame = window.requestAnimationFrame(() => {
      setToasts((current) => [...persisted, ...current].slice(-3))
    })
    const timeout = window.setTimeout(() => {
      if (persisted[0]) dismissToast(persisted[0].id)
    }, TOAST_MS)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
    }
  }, [dismissToast])

  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-relevant="additions">
        {toasts.map((toast) => (
          <div className={`toast${toast.leaving ? ' is-leaving' : ''}`} role="status" key={toast.id}>
            {toast.success ? <SavedCheckSprout /> : null}
            <div>
              <p>{toast.message}</p>
              <p className="meta">{formatDateTime(toast.at)}</p>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
