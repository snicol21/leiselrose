import { describe, expect, it } from 'vitest'
import { computeStudioAnalytics, formatStudioDateTime } from '../../src/lib/analytics'

describe('studio analytics', () => {
  const now = new Date('2026-12-24T12:00:00.000Z')
  const sets = [
    {
      clientId: '1',
      completedAt: '2026-12-02T12:00:00.000Z',
      priceCents: 5000,
      durationMinutes: 60,
      technique: 'Gel Polish',
    },
    {
      clientId: '1',
      completedAt: '2026-12-20T12:00:00.000Z',
      priceCents: 8000,
      durationMinutes: 120,
      technique: 'Gel-X',
    },
    {
      clientId: '2',
      completedAt: '2026-11-10T12:00:00.000Z',
      priceCents: 7000,
      durationMinutes: 90,
      technique: 'Gel-X',
    },
  ]

  it('calculates revenue, frequency, repeat clients, and average duration by technique', () => {
    const analytics = computeStudioAnalytics(sets, now)
    expect(analytics.revenueAllTimeCents).toBe(20000)
    expect(analytics.revenueThisMonthCents).toBe(13000)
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
          durationMinutes: 0,
          technique: 'Unknown',
        },
      ],
      now,
    )
    expect(analytics.revenueAllTimeCents).toBe(24000)
    expect(analytics.totalSets).toBe(4)
    expect(analytics.activeClients).toBe(2)
  })

  it('formats studio timestamps in Mountain Time', () => {
    expect(formatStudioDateTime('2026-12-25T03:43:00.000Z')).toBe('Dec 24, 2026, 8:43 PM MT')
  })
})
