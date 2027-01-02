import { describe, expect, it } from 'vitest'
import {
  earningsBarAmountLabel,
  earningsChartLayout,
  earningsChartMonths,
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
    expect(earningsChartLayout(2)).toBe('plain')
    expect(earningsChartLayout(4)).toBe('bars')
  })

  it('labels July 2026 through January 2027 and keeps non-zero bar amounts', () => {
    const months = [
      month('2027-01', 4000),
      month('2026-12', 17000),
      month('2026-11', 13000),
      month('2026-10', 12000),
      month('2026-09', 11000),
      month('2026-08', 9000),
      month('2026-07', 8000),
    ]
    const chartMonths = earningsChartMonths(months)
    expect(chartMonths.map((entry) => entry.key)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
    ])
    expect(chartMonths.map((entry) => studioMonthShortLabel(entry.key))).toEqual([
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
      'Jan',
    ])
    expect(chartMonths.map((entry) => earningsBarAmountLabel(entry.receivedCents))).toEqual([
      '$80',
      '$90',
      '$110',
      '$120',
      '$130',
      '$170',
      '$40',
    ])
    expect(chartMonths.every((entry) => entry.receivedCents > 0)).toBe(true)
  })

  it('uses the same received total on the chart as each month row', () => {
    const months = [
      { ...month('2027-01', 4000), chargedCents: 3500, tipsCents: 500 },
      { ...month('2026-12', 17000), chargedCents: 1000, tipsCents: 0 },
      { ...month('2026-11', 13000), chargedCents: 12000, tipsCents: 1000 },
    ]
    const chartMonths = earningsChartMonths(months)
    expect(chartMonths).toHaveLength(3)
    for (const chartMonth of chartMonths) {
      const row = months.find((entry) => entry.key === chartMonth.key)
      expect(row).toBeDefined()
      expect(chartMonth.receivedCents).toBe(row?.receivedCents)
      expect(earningsBarAmountLabel(chartMonth.receivedCents)).toBe(
        earningsBarAmountLabel(row?.receivedCents || 0),
      )
    }
    expect(chartMonths.find((entry) => entry.key === '2026-12')?.receivedCents).toBe(17000)
  })
})
