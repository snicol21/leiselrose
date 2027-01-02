'use client'

import { useEffect } from 'react'
import { bindBuildSkewRecovery } from '@/lib/build-skew-recovery'

export function BuildSkewRecovery() {
  useEffect(() => bindBuildSkewRecovery(), [])
  return null
}
