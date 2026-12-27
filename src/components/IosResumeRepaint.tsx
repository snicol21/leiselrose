'use client'

import { useEffect } from 'react'
import { bindIosResumeRepaint } from '@/lib/ios-resume-repaint'

export function IosResumeRepaint() {
  useEffect(() => bindIosResumeRepaint(), [])
  return null
}
