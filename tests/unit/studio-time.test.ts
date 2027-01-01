import { describe, expect, it } from 'vitest'
import {
  computeStudioAnalytics,
  formatDate,
  formatDateTime,
  formatStudioVisitDay,
  groupStudioEarningsByMonth,
  studioMonthKey,
} from '../../src/lib/analytics'
import {
  appointmentRelativeDayLabel,
  groupAppointmentsByLocalDay,
  groupAppointmentsByTime,
} from '../../src/lib/studio-appointments-ui'
import { todayLocalDateInputValue, toDateInputValue } from '../../src/lib/studio-sets'
import {
  addStudioDays,
  isSameStudioDay,
  parseStudioInstant,
  studioDayKey,
  studioEndOfDay,
  studioEndOfMonth,
  studioEndOfYear,
  studioMonthRange,
  studioStartOfDay,
  studioStartOfMonth,
  studioStartOfYear,
  studioToday,
  studioYear,
  toStudioDatetimeLocalValue,
} from '../../src/lib/studio-time'

const DEC_31_EVENING_MT = new Date('2027-01-01T03:30:00.000Z')
const JAN_1_AFTER_MIDNIGHT_MT = new Date('2027-01-01T07:30:00.000Z')
const SPRING_FORWARD_MORNING = new Date('2026-03-08T09:30:00.000Z')
const FALL_BACK_MORNING = new Date('2026-11-01T08:30:00.000Z')

describe('studio time', () => {
  it('keeps 8:30 PM Mountain on December 31 in December', () => {
    expect(studioToday(DEC_31_EVENING_MT)).toBe('2026-12-31')
    expect(studioMonthKey(DEC_31_EVENING_MT)).toBe('2026-12')
    expect(studioDayKey(DEC_31_EVENING_MT)).toBe('2026-12-31')
    expect(studioYear(DEC_31_EVENING_MT)).toBe(2026)
    expect(todayLocalDateInputValue(DEC_31_EVENING_MT)).toBe('2026-12-31')
    expect(isSameStudioDay('2027-01-01T03:30:00.000Z', DEC_31_EVENING_MT)).toBe(true)
  })

  it('starts January after midnight Mountain on January 1', () => {
    expect(studioToday(JAN_1_AFTER_MIDNIGHT_MT)).toBe('2027-01-01')
    expect(studioMonthKey(JAN_1_AFTER_MIDNIGHT_MT)).toBe('2027-01')
    expect(studioYear(JAN_1_AFTER_MIDNIGHT_MT)).toBe(2027)
  })

  it('counts December earnings at 8:30 PM Mountain on December 31', () => {
    const sets = [
      {
        clientId: '1',
        completedAt: '2026-12-20T20:00:00.000Z',
        priceCents: 8000,
        tipCents: 1500,
      },
      {
        clientId: '2',
        completedAt: '2027-01-01T03:00:00.000Z',
        priceCents: 5000,
        tipCents: 0,
      },
    ]
    const analytics = computeStudioAnalytics(sets, DEC_31_EVENING_MT)
    expect(analytics.revenueThisMonthCents).toBe(14500)
    const grouped = groupStudioEarningsByMonth(
      [
        {
          id: 1,
          title: 'December set',
          completedAt: '2026-12-20T20:00:00.000Z',
          priceCents: 8000,
          tipCents: 1500,
          clientFirstName: 'Avery',
        },
        {
          id: 2,
          title: 'New Year Eve set',
          completedAt: '2027-01-01T03:00:00.000Z',
          priceCents: 5000,
          tipCents: 0,
          clientFirstName: 'Jordan',
        },
      ],
      DEC_31_EVENING_MT,
    )
    expect(grouped.currentMonthKey).toBe('2026-12')
    expect(grouped.months[0]?.key).toBe('2026-12')
    expect(grouped.months[0]?.label).toBe('December 2026')
    expect(grouped.months[0]?.setCount).toBe(2)
    expect(studioMonthKey('2027-01-01T03:00:00.000Z')).toBe('2026-12')
  })

  it('rolls this month to January after midnight Mountain', () => {
    const analytics = computeStudioAnalytics(
      [
        {
          clientId: '1',
          completedAt: '2026-12-20T20:00:00.000Z',
          priceCents: 8000,
          tipCents: 1500,
        },
      ],
      JAN_1_AFTER_MIDNIGHT_MT,
    )
    expect(analytics.revenueThisMonthCents).toBe(0)
    expect(studioMonthKey(JAN_1_AFTER_MIDNIGHT_MT)).toBe('2027-01')
  })

  it('uses Denver midnight for day, month, and year bounds', () => {
    expect(studioStartOfDay(DEC_31_EVENING_MT)?.toISOString()).toBe('2026-12-31T07:00:00.000Z')
    expect(studioEndOfDay(DEC_31_EVENING_MT)?.toISOString()).toBe('2027-01-01T07:00:00.000Z')
    expect(studioStartOfMonth(DEC_31_EVENING_MT)?.toISOString()).toBe('2026-12-01T07:00:00.000Z')
    expect(studioEndOfMonth(DEC_31_EVENING_MT)?.toISOString()).toBe('2027-01-01T07:00:00.000Z')
    expect(studioStartOfYear(DEC_31_EVENING_MT)?.toISOString()).toBe('2026-01-01T07:00:00.000Z')
    expect(studioEndOfYear(DEC_31_EVENING_MT)?.toISOString()).toBe('2027-01-01T07:00:00.000Z')
    expect(studioMonthRange('2026-12')).toEqual({
      start: '2026-12-01T07:00:00.000Z',
      end: '2027-01-01T07:00:00.000Z',
    })
  })

  it('keeps DST day bounds on America/Denver offsets', () => {
    expect(studioToday(SPRING_FORWARD_MORNING)).toBe('2026-03-08')
    expect(studioStartOfDay(SPRING_FORWARD_MORNING)?.toISOString()).toBe('2026-03-08T07:00:00.000Z')
    expect(studioEndOfDay(SPRING_FORWARD_MORNING)?.toISOString()).toBe('2026-03-09T06:00:00.000Z')
    expect(studioMonthRange('2026-03')).toEqual({
      start: '2026-03-01T07:00:00.000Z',
      end: '2026-04-01T06:00:00.000Z',
    })
    expect(studioToday(FALL_BACK_MORNING)).toBe('2026-11-01')
    expect(studioStartOfDay(FALL_BACK_MORNING)?.toISOString()).toBe('2026-11-01T06:00:00.000Z')
    expect(studioEndOfDay(FALL_BACK_MORNING)?.toISOString()).toBe('2026-11-02T07:00:00.000Z')
    expect(studioMonthRange('2026-11')).toEqual({
      start: '2026-11-01T06:00:00.000Z',
      end: '2026-12-01T07:00:00.000Z',
    })
  })

  it('labels today and tomorrow from the Denver calendar', () => {
    expect(appointmentRelativeDayLabel('2027-01-01T03:00:00.000Z', DEC_31_EVENING_MT)).toBe('Today')
    expect(appointmentRelativeDayLabel('2027-01-01T16:00:00.000Z', DEC_31_EVENING_MT)).toBe('Tomorrow')
    expect(appointmentRelativeDayLabel('2027-01-01T16:00:00.000Z', JAN_1_AFTER_MIDNIGHT_MT)).toBe('Today')
    const groups = groupAppointmentsByLocalDay(
      [
        { scheduledFor: '2027-01-01T03:00:00.000Z' },
        { scheduledFor: '2027-01-01T05:00:00.000Z' },
        { scheduledFor: '2027-01-01T16:00:00.000Z' },
      ],
      DEC_31_EVENING_MT,
    )
    expect(groups.map((group) => group.key)).toEqual(['2026-12-31', '2027-01-01'])
    expect(groups.map((group) => group.label)).toEqual(['Today', 'Tomorrow'])
    const split = groupAppointmentsByTime(
      [
        { id: 1, scheduledFor: '2027-01-01T04:00:00.000Z' },
        { id: 2, scheduledFor: '2027-01-01T02:00:00.000Z' },
      ],
      DEC_31_EVENING_MT,
    )
    expect(split.upcoming.map((row) => row.id)).toEqual([1])
    expect(split.past.map((row) => row.id)).toEqual([2])
  })

  it('formats visit dates in Mountain Time', () => {
    expect(formatDate('2027-01-01T03:30:00.000Z')).toBe('Dec 31, 2026')
    expect(formatDateTime('2027-01-01T03:30:00.000Z')).toBe('Dec 31, 2026, 8:30 PM')
    expect(formatStudioVisitDay('2027-01-01T03:30:00.000Z')).toEqual({ day: '31', weekday: 'Thu' })
    expect(toDateInputValue('2027-01-01T03:30:00.000Z')).toBe('2026-12-31')
    expect(toStudioDatetimeLocalValue('2027-01-01T03:30:00.000Z')).toBe('2026-12-31T20:30')
    expect(parseStudioInstant('2026-12-31T20:30')?.toISOString()).toBe('2027-01-01T03:30:00.000Z')
    expect(addStudioDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})
