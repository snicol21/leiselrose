import { describe, expect, it } from 'vitest'
import {
  computeStudioAnalytics,
  formatMoney,
  formatStudioDateTime,
  formatDisplayMoney,
  formatStudioMonthLabel,
  formatStudioSetListMoney,
  formatStudioSetMoney,
  formatStudioVisitDay,
  groupStudioEarningsByMonth,
  pageStudioEarningsMonthKeys,
  studioEarningsMonthKeys,
  studioEarningsMonthTotals,
  studioMonthKey,
  studioMonthRange,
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
    },
    {
      clientId: '1',
      completedAt: '2026-12-20T12:00:00.000Z',
      priceCents: 8000,
      tipCents: 1500,
    },
    {
      clientId: '2',
      completedAt: '2026-11-10T12:00:00.000Z',
      priceCents: 7000,
      tipCents: 500,
    },
  ]

  it('calculates revenue, frequency, and repeat clients', () => {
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

  it('groups earnings by the same Denver visit month analytics uses', () => {
    const grouped = groupStudioEarningsByMonth(
      [
        {
          id: 3,
          title: 'Late set',
          completedAt: '2026-12-20T12:00:00.000Z',
          priceCents: 8000,
          tipCents: 1500,
          clientFirstName: 'Avery',
        },
        {
          id: 1,
          title: 'Early set',
          completedAt: '2026-12-02T12:00:00.000Z',
          priceCents: 5000,
          tipCents: 1000,
          clientFirstName: 'Avery',
        },
        {
          id: 2,
          title: 'November set',
          completedAt: '2026-11-10T12:00:00.000Z',
          priceCents: 7000,
          tipCents: 500,
          clientFirstName: 'Jordan',
        },
      ],
      now,
    )
    const analytics = computeStudioAnalytics(sets, now)
    expect(studioMonthKey('2026-12-02T12:00:00.000Z')).toBe('2026-12')
    expect(grouped.currentMonthKey).toBe('2026-12')
    expect(grouped.months.map((month) => month.key)).toEqual(['2026-12', '2026-11'])
    expect(grouped.months[0]?.label).toBe('December 2026')
    expect(grouped.months[0]?.setCount).toBe(2)
    expect(grouped.months[0]?.sets.map((set) => set.id)).toEqual([3, 1])
    expect(grouped.months[0]?.receivedCents).toBe(analytics.revenueThisMonthCents)
    expect(grouped.months[0]?.tipsCents).toBe(analytics.tipsThisMonthCents)
    expect(grouped.months.reduce((sum, month) => sum + month.receivedCents, 0)).toBe(
      analytics.revenueAllTimeCents,
    )
    expect(grouped.months.reduce((sum, month) => sum + month.tipsCents, 0)).toBe(analytics.tipsAllTimeCents)
    expect(grouped.months.reduce((sum, month) => sum + month.chargedCents, 0)).toBe(
      analytics.chargedAllTimeCents,
    )
    expect(formatStudioMonthLabel('2026-11')).toBe('November 2026')
    expect(formatStudioVisitDay('2026-12-02T12:00:00.000Z')).toEqual({ day: '2', weekday: 'Wed' })
  })

  it('pages earnings months newest first without dropping all-time keys', () => {
    const keys = studioEarningsMonthKeys([
      { completedAt: '2026-12-02T12:00:00.000Z' },
      { completedAt: '2026-11-10T12:00:00.000Z' },
      { completedAt: '2025-01-04T12:00:00.000Z' },
      { completedAt: '2026-12-20T12:00:00.000Z' },
    ])
    expect(keys).toEqual(['2026-12', '2026-11', '2025-01'])
    expect(pageStudioEarningsMonthKeys(keys, 0, 2)).toEqual({
      keys: ['2026-12', '2026-11'],
      nextOffset: 2,
      hasMore: true,
    })
    expect(pageStudioEarningsMonthKeys(keys, 2, 2)).toEqual({
      keys: ['2025-01'],
      nextOffset: 3,
      hasMore: false,
    })
    expect(studioMonthRange('2026-12')).toEqual({
      start: '2026-12-01T07:00:00.000Z',
      end: '2027-01-01T07:00:00.000Z',
    })
    expect(
      studioEarningsMonthTotals([
        { completedAt: '2026-12-02T12:00:00.000Z', priceCents: 5000, tipCents: 1000 },
        { completedAt: '2026-12-20T12:00:00.000Z', priceCents: 8000, tipCents: 1500 },
        { completedAt: '2025-01-04T12:00:00.000Z', priceCents: 20000, tipCents: 0 },
      ]),
    ).toEqual([
      { key: '2026-12', receivedCents: 15500 },
      { key: '2025-01', receivedCents: 20000 },
    ])
  })
})
