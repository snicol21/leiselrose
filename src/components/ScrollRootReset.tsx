'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { getScrollRootElement } from '@/lib/scroll-root'

export function ScrollRootReset() {
  const pathname = usePathname()

  useEffect(() => {
    const root = getScrollRootElement()
    if (root) root.scrollTop = 0
  }, [pathname])

  return null
}
