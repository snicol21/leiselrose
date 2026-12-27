'use client'

import { useEffect } from 'react'
import { bindChunkLoadRecovery } from '@/lib/chunk-load-recovery'

export function ChunkLoadRecovery() {
  useEffect(() => bindChunkLoadRecovery(), [])
  return null
}
