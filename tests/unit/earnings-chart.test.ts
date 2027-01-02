import { describe, expect, it } from 'vitest'
import {
  earningsChartLayout,
  earningsChartMonths,
  earningsReceivedChipLabel,
  previousStudioMonthKey,
  studioMonthShortLabel,
} from '@/lib/earnings-motion'
import type { StudioEarningsMonth } from '@/lib/analytics'

function month(key: string, receivedCents: number): StudioEarningsMonth {
  return {
    key,
    label: key,
    setCount: 1,
    chargedCents: receivedCents,
    tipsCents: 0,
    receivedCents,
    sets: [],
  }
}

describe('earnings chart layout', () => {
  it('hides the chart until three months exist and caps the bars at 12', () => {
    const two = [month('2027-01', 8000), month('2026-12', 5000)]
    const many = Array.from({ length: 14 }, (_, index) => month(`2026-${String(14 - index).padStart(2, '0')}`, 1000 + index))
    expect(earningsChartMonths(two)).toEqual([])
    expect(earningsChartMonths(many)).toHaveLength(12)
    expect(earningsChartMonths(many)[0]?.key).toBe('2026-03')
    expect(previousStudioMonthKey('2027-01')).toBe('2026-12')
    expect(studioMonthShortLabel('2026-12')).toBe('Dec')
  })

  it('builds the comparison chip from this month and previous month received', () => {
    const months = [month('2027-01', 8000), month('2026-12', 5000)]
    expect(
      earningsReceivedChipLabel({
        monthCount: 2,
        currentMonthKey: '2027-01',
        thisMonthReceivedCents: 8000,
        months,
      }),
    ).toBe('Up $30 from December')
    expect(
      earningsReceivedChipLabel({
        monthCount: 2,
        currentMonthKey: '2027-01',
        thisMonthReceivedCents: 2000,
        months,
      }),
    ).toBe('Down $30 from December')
    expect(
      earningsReceivedChipLabel({
        monthCount: 1,
        currentMonthKey: '2027-01',
        thisMonthReceivedCents: 8000,
        months: [month('2027-01', 8000)],
      }),
    ).toBeNull()
    expect(
      earningsReceivedChipLabel({
        monthCount: 3,
        currentMonthKey: '2027-01',
        thisMonthReceivedCents: 8000,
        months: [...months, month('2026-11', 4000)],
      }),
    ).toBeNull()
    expect(earningsChartLayout(2, 'Up $30 from December')).toBe('chip')
    expect(earningsChartLayout(4, null)).toBe('bars')
  })
})
