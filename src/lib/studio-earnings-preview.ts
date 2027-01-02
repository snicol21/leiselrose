import type { StudioAnalytics, StudioEarningsMonth } from '@/lib/analytics'
import { studioMonthKey } from '@/lib/studio-time'
import { previousStudioMonthKey, studioMonthName } from '@/lib/earnings-motion'
import { highestMonthKey } from '@/lib/rose-draw'
import type { StudioEarningsMonthPage } from '@/lib/studio-earnings-query'
import { canUseTestHelpers } from '@/lib/test-mode'

const EARNINGS_BARS_PREVIEW = 'bars'

function monthFromKey(
  key: string,
  receivedCents: number,
  setCount: number,
): StudioEarningsMonth {
  const chargedCents = Math.max(0, receivedCents - 500)
  const tipsCents = receivedCents - chargedCents
  return {
    key,
    label: `${studioMonthName(key)} ${key.slice(0, 4)}`,
    setCount,
    chargedCents,
    tipsCents,
    receivedCents,
    sets: [
      {
        id: Number(key.replace('-', '')),
        title: 'Preview set',
        completedAt: `${key}-15T18:00:00.000Z`,
        clientFirstName: 'Preview',
        chargedCents,
        tipCents: tipsCents,
        receivedCents,
      },
    ],
  }
}

export function studioEarningsBarsPreview(now: Date = new Date()): {
  analytics: StudioAnalytics
  earnings: StudioEarningsMonthPage
} {
  const currentMonthKey = studioMonthKey(now) || '2027-01'
  const previousKey = previousStudioMonthKey(currentMonthKey) || '2026-12'
  const olderKey = previousStudioMonthKey(previousKey) || '2026-11'
  const oldestKey = previousStudioMonthKey(olderKey) || '2026-10'
  const months = [
    monthFromKey(currentMonthKey, 18000, 3),
    monthFromKey(previousKey, 12000, 2),
    monthFromKey(olderKey, 9000, 2),
    monthFromKey(oldestKey, 15000, 2),
  ]
  const thisMonth = months[0]
  const analytics: StudioAnalytics = {
    chargedAllTimeCents: months.reduce((sum, month) => sum + month.chargedCents, 0),
    tipsAllTimeCents: months.reduce((sum, month) => sum + month.tipsCents, 0),
    revenueAllTimeCents: months.reduce((sum, month) => sum + month.receivedCents, 0),
    chargedThisMonthCents: thisMonth?.chargedCents || 0,
    tipsThisMonthCents: thisMonth?.tipsCents || 0,
    revenueThisMonthCents: thisMonth?.receivedCents || 0,
    totalSets: months.reduce((sum, month) => sum + month.setCount, 0),
    activeClients: 3,
    repeatClients: 1,
    setsPerWeek: 1,
    setsPerMonth: 4,
  }
  return {
    analytics,
    earnings: {
      months,
      nextOffset: months.length,
      hasMore: false,
      currentMonthKey,
      bestMonthKey: highestMonthKey(months),
    },
  }
}

export function wantsEarningsBarsPreview(preview: string | string[] | undefined): boolean {
  if (!canUseTestHelpers()) return false
  const value = Array.isArray(preview) ? preview[0] : preview
  return value === EARNINGS_BARS_PREVIEW
}
