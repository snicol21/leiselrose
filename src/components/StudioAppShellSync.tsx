'use client'

import { usePathname } from 'next/navigation'
import { useLayoutEffect } from 'react'
import { isStudioAppShellPath, STUDIO_APP_SHELL_CLASS } from '@/lib/studio-app-shell'

export function StudioAppShellSync() {
  const pathname = usePathname()

  useLayoutEffect(() => {
    const root = document.documentElement
    if (isStudioAppShellPath(pathname)) root.classList.add(STUDIO_APP_SHELL_CLASS)
    else root.classList.remove(STUDIO_APP_SHELL_CLASS)
  }, [pathname])

  return null
}
