import { describe, expect, it } from 'vitest'
import { computeStudioAnalytics } from '../../src/lib/analytics'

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
})
