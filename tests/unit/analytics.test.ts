import { describe, expect, it } from 'vitest'
import {
  computeStudioAnalytics,
  formatMoney,
  formatStudioDateTime,
  formatDisplayMoney,
  formatStudioSetListMoney,
  formatStudioSetMoney,
  totalReceivedCents,
} from '../../src/lib/analytics'

describe('studio analytics', () => {
  const now = new Date('2026-12-24T12:00:00.000Z')
  const sets = [
    {
      clientId: '1',
      completedAt: '2026-12-02T12:00:00.000Z',
      priceCents: 5000,
      tipCents: 1000,
      durationMinutes: 60,
      technique: 'Gel Polish',
    },
    {
      clientId: '1',
      completedAt: '2026-12-20T12:00:00.000Z',
      priceCents: 8000,
      tipCents: 1500,
      durationMinutes: 120,
      technique: 'Gel-X',
    },
    {
      clientId: '2',
      completedAt: '2026-11-10T12:00:00.000Z',
      priceCents: 7000,
      tipCents: 500,
      durationMinutes: 90,
      technique: 'Gel-X',
    },
  ]

  it('calculates revenue, frequency, repeat clients, and average duration by technique', () => {
    const analytics = computeStudioAnalytics(sets, now)
    expect(analytics.chargedAllTimeCents).toBe(20000)
    expect(analytics.tipsAllTimeCents).toBe(3000)
    expect(analytics.revenueAllTimeCents).toBe(23000)
    expect(analytics.chargedThisMonthCents).toBe(13000)
    expect(analytics.tipsThisMonthCents).toBe(2500)
    expect(analytics.revenueThisMonthCents).toBe(15500)
    expect(analytics.totalSets).toBe(3)
    expect(analytics.activeClients).toBe(2)
    expect(analytics.repeatClients).toBe(1)
    expect(analytics.setsPerWeek).toBeGreaterThan(0)
    expect(analytics.setsPerMonth).toBeGreaterThan(0)
    expect(analytics.averageDurationByTechnique).toEqual([
      { technique: 'Gel Polish', averageMinutes: 60, setCount: 1 },
      { technique: 'Gel-X', averageMinutes: 105, setCount: 2 },
    ])
  })

  it('counts unassigned sets toward revenue without treating them as a client', () => {
    const analytics = computeStudioAnalytics(
      [
        ...sets,
        {
          clientId: '',
          completedAt: '2026-12-21T12:00:00.000Z',
          priceCents: 4000,
          tipCents: 0,
          durationMinutes: 0,
          technique: 'Unknown',
        },
      ],
      now,
    )
    expect(analytics.revenueAllTimeCents).toBe(27000)
    expect(analytics.totalSets).toBe(4)
    expect(analytics.activeClients).toBe(2)
  })

  it('returns zeros instead of NaN when the studio has no sets', () => {
    const analytics = computeStudioAnalytics([], now)
    expect(analytics.revenueAllTimeCents).toBe(0)
    expect(analytics.revenueThisMonthCents).toBe(0)
    expect(analytics.chargedAllTimeCents).toBe(0)
    expect(analytics.tipsAllTimeCents).toBe(0)
    expect(analytics.totalSets).toBe(0)
    expect(analytics.setsPerWeek).toBe(0)
    expect(analytics.setsPerMonth).toBe(0)
    expect(analytics.averageDurationByTechnique).toEqual([])
    expect(formatMoney(Number.NaN)).toBe('$0.00')
    expect(totalReceivedCents(6500, 1000)).toBe(7500)
    expect(formatStudioSetMoney(6500, 1000)).toBe('$65 + $10 tip')
    expect(formatStudioSetMoney(6500, 0)).toBe('$65')
    expect(formatStudioSetMoney(0, 2000)).toBe('$20 tip')
    expect(formatStudioSetMoney(0, 0)).toBeNull()
    expect(formatStudioSetListMoney(3500, 0)).toBe('$35')
    expect(formatStudioSetListMoney(3500, 500)).toBe('$35 + $5 tip')
    expect(formatStudioSetListMoney(3550, 0)).toBe('$35.50')
    expect(formatStudioSetListMoney(0, 500)).toBe('$5 tip')
    expect(formatStudioSetListMoney(0, 0)).toBeNull()
    expect(formatStudioSetListMoney(null, null)).toBeNull()
    expect(formatStudioSetListMoney(undefined, undefined)).toBeNull()
    expect(formatDisplayMoney(0)).toBeNull()
    expect(formatDisplayMoney(null)).toBeNull()
    expect(formatDisplayMoney(3500)).toBe('$35')
    expect(formatDisplayMoney(3550)).toBe('$35.50')
  })

  it('formats studio timestamps in Mountain Time', () => {
    expect(formatStudioDateTime('2026-12-25T03:43:00.000Z')).toBe('Dec 24, 2026, 8:43 PM MT')
  })
})
