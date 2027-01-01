import { describe, expect, it } from 'vitest'
import {
  appointmentRelativeDayLabel,
  formatAppointmentDayLabel,
  formatAppointmentHeadline,
  groupAppointmentsByLocalDay,
  studioClientHistoryHref,
} from '../../src/lib/studio-appointments-ui'

describe('studio appointment date labels', () => {
  const now = new Date('2027-01-07T15:00:00')

  it('formats the card headline as weekday, date, and time', () => {
    expect(formatAppointmentHeadline('2027-01-07T06:18:00')).toBe('Thu, Jan 7 · 6:18 AM')
  })

  it('labels today and tomorrow without hiding the clock time', () => {
    expect(appointmentRelativeDayLabel('2027-01-07T18:00:00', now)).toBe('Today')
    expect(appointmentRelativeDayLabel('2027-01-08T09:00:00', now)).toBe('Tomorrow')
    expect(appointmentRelativeDayLabel('2027-01-09T09:00:00', now)).toBeNull()
    expect(formatAppointmentDayLabel('2027-01-09T09:00:00', now)).toBe('Sat, Jan 9')
  })

  it('groups upcoming visits by local day in soonest-first order', () => {
    const groups = groupAppointmentsByLocalDay(
      [
        { scheduledFor: '2027-01-07T18:00:00' },
        { scheduledFor: '2027-01-07T20:00:00' },
        { scheduledFor: '2027-01-08T10:00:00' },
      ],
      now,
    )
    expect(groups.map((group) => group.label)).toEqual(['Today', 'Tomorrow'])
    expect(groups[0]?.appointments).toHaveLength(2)
    expect(groups[1]?.appointments).toHaveLength(1)
  })

  it('builds a client history href only when the appointment has a linked client', () => {
    expect(studioClientHistoryHref(12)).toBe('/studio/clients/12')
    expect(studioClientHistoryHref(null)).toBeNull()
    expect(studioClientHistoryHref(undefined)).toBeNull()
    expect(studioClientHistoryHref(0)).toBeNull()
  })
})
