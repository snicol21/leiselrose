'use client'

import { useEffect, type RefObject } from 'react'

export function useDialogFocus(active: boolean, focusRef?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    focusRef?.current?.focus()
    return () => {
      previous?.focus()
    }
  }, [active, focusRef])
}
