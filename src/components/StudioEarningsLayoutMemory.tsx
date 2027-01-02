'use client'

import { useEffect } from 'react'
import {
  EARNINGS_LAYOUT_STORAGE_KEY,
  type EarningsChartLayout,
  type EarningsLayoutMemory,
} from '@/lib/earnings-motion'

function writeEarningsLayoutMemory(memory: EarningsLayoutMemory) {
  if (typeof window === 'undefined') return
  window.sessionStorage.setItem(EARNINGS_LAYOUT_STORAGE_KEY, JSON.stringify(memory))
}

export function readEarningsLayoutMemory(): EarningsLayoutMemory | null {
  if (typeof window === 'undefined') return null
  const raw = window.sessionStorage.getItem(EARNINGS_LAYOUT_STORAGE_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<EarningsLayoutMemory>
    if (
      parsed.layout === 'chip' ||
      parsed.layout === 'bars' ||
      parsed.layout === 'plain' ||
      parsed.layout === 'empty'
    ) {
      return {
        layout: parsed.layout,
        barCount: Math.max(0, Math.min(12, Number(parsed.barCount) || 0)),
      }
    }
  } catch {
    return null
  }
  return null
}

export function StudioEarningsLayoutMemory({
  layout,
  barCount,
}: {
  layout: EarningsChartLayout
  barCount: number
}) {
  useEffect(() => {
    writeEarningsLayoutMemory({ layout, barCount })
  }, [layout, barCount])
  return null
}
