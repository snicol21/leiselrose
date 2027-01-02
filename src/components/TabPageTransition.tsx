'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef, type ReactNode } from 'react'
import { TAB_SHIFT_MS, isMainTabPath, motionPrefersReduced } from '@/lib/motion'

export function TabPageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const previous = useRef<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const from = previous.current
    previous.current = pathname
    const node = rootRef.current
    if (!node || !from || from === pathname) return
    if (!isMainTabPath(from) || !isMainTabPath(pathname)) return
    if (motionPrefersReduced()) return
    node.classList.add('is-shifting')
    node.dataset.tabShift = '1'
    document.documentElement.dataset.tabShift = '1'
    const timer = window.setTimeout(() => {
      node.classList.remove('is-shifting')
      node.dataset.tabShift = '0'
      delete document.documentElement.dataset.tabShift
    }, TAB_SHIFT_MS)
    return () => {
      window.clearTimeout(timer)
      node.classList.remove('is-shifting')
      node.dataset.tabShift = '0'
      delete document.documentElement.dataset.tabShift
    }
  }, [pathname])

  return (
    <div ref={rootRef} className="tab-page-shift" data-tab-shift="0">
      {children}
    </div>
  )
}
