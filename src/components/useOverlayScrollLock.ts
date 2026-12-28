'use client'

import { useEffect } from 'react'
import { lockOverlayScroll } from '@/lib/overlay-scroll-lock'

export function useOverlayScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return
    return lockOverlayScroll()
  }, [locked])
}
