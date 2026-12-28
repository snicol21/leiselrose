'use client'

import { useEffect } from 'react'
import { startSafeAreaInsetBottomSync } from '@/lib/safe-area-insets'

export function SafeAreaInsets() {
  useEffect(() => startSafeAreaInsetBottomSync(), [])
  return null
}
