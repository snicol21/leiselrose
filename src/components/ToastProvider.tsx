'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { formatDateTime } from '@/lib/analytics'

type ToastItem = {
  id: number
  message: string
  at: string
}

type ToastContextValue = {
  showToast: (message: string) => void
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => undefined,
})

const STORAGE_KEY = 'leiselrose-studio-toast'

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
    return [{ id: Date.now(), message: parsed.message, at: parsed.at || new Date().toISOString() }]
  } catch {
    return []
  }
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const showToast = useCallback((message: string) => {
    const item = { id: Date.now() + Math.random(), message, at: new Date().toISOString() }
    setToasts((current) => [...current.slice(-2), item])
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== item.id))
    }, 5200)
  }, [])

  useEffect(() => {
    const persisted = readPersistedToast()
    if (!persisted.length) return
    const frame = window.requestAnimationFrame(() => {
      setToasts((current) => [...persisted, ...current].slice(-3))
    })
    const timeout = window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== persisted[0]?.id))
    }, 5200)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
    }
  }, [])

  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-relevant="additions">
        {toasts.map((toast) => (
          <div className="toast" role="status" key={toast.id}>
            <p>{toast.message}</p>
            <p className="meta">{formatDateTime(toast.at)}</p>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
