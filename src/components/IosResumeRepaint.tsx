'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import {
  bindIosResumeRepaint,
  bindIosRouteRepaint,
  shouldRepaintOnRouteChange,
  startIosRouteRepaint,
} from '@/lib/ios-resume-repaint'

export function IosResumeRepaint() {
  const pathname = usePathname()
  const previousPathname = useRef<string | null>(null)

  useEffect(() => bindIosResumeRepaint(), [])
  useEffect(() => bindIosRouteRepaint(), [])

  useEffect(() => {
    const previous = previousPathname.current
    previousPathname.current = pathname
    if (!shouldRepaintOnRouteChange(previous, pathname)) return
    const handle = startIosRouteRepaint()
    return () => handle.cancel()
  }, [pathname])

  return null
}
