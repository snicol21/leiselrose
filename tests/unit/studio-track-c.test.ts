import { describe, expect, it } from 'vitest'
import { reminderResultMessage, smsKindLabel, smsStatusLabel } from '../../src/lib/sms-labels'
import { clientMatchesQuery } from '../../src/lib/studio-client-search'
import { STUDIO_ACTIVITY_DESTINATIONS, studioActivityHref } from '../../src/lib/studio-activity-links'
import {
  appointmentMatchesQuery,
  groupAppointmentsByTime,
  reminderButtonLabel,
  toDatetimeLocalValue,
} from '../../src/lib/studio-appointments-ui'

describe('studio SMS labels', () => {
  it('maps raw SMS statuses and kinds to plain language', () => {
    expect(smsStatusLabel('sent')).toBe('Sent')
    expect(smsStatusLabel('dry_run')).toBe('Logged only in test mode')
    expect(smsStatusLabel('failed')).toBe('Failed')
    expect(smsStatusLabel('skipped_opt_out')).toBe('Not sent: client opted out')
    expect(smsKindLabel('login')).toBe('Login code')
    expect(smsKindLabel('reminder')).toBe('Reminder')
  })

  it('matches reminder toasts to the actual send result', () => {
    expect(reminderResultMessage('sent', 'Millie')).toBe('Reminder text sent to Millie')
    expect(reminderResultMessage('skipped_opt_out', 'Millie')).toBe('Not sent: Millie opted out')
    expect(reminderResultMessage('dry_run', 'Millie')).toBe('Logged only in test mode for Millie')
    expect(reminderResultMessage('failed', 'Millie')).toBe('Reminder failed for Millie')
    expect(reminderResultMessage('failed', 'Millie', 'Rate limited')).toBe(
      'Reminder failed for Millie. Try again later.',
    )
  })
})

describe('studio client search and appointment grouping', () => {
  it('filters clients by name, phone, or email', () => {
    const millie = { displayName: 'Millie Rose', phone: '+18015551234', email: 'millie@example.com' }
    expect(clientMatchesQuery(millie, 'mill')).toBe(true)
    expect(clientMatchesQuery(millie, '801555')).toBe(true)
    expect(clientMatchesQuery(millie, 'EXAMPLE')).toBe(true)
    expect(clientMatchesQuery(millie, 'peach')).toBe(false)
  })

  it('groups upcoming appointments soonest first and past appointments newest first', () => {
    const grouped = groupAppointmentsByTime(
      [
        { id: 1, scheduledFor: '2026-12-20T16:00:00.000Z' },
        { id: 2, scheduledFor: '2026-12-28T16:00:00.000Z' },
        { id: 3, scheduledFor: '2026-12-26T16:00:00.000Z' },
        { id: 4, scheduledFor: '2026-12-10T16:00:00.000Z' },
      ],
      new Date('2026-12-25T18:00:00.000Z'),
    )
    expect(grouped.upcoming.map((row) => row.id)).toEqual([3, 2])
    expect(grouped.past.map((row) => row.id)).toEqual([1, 4])
  })

  it('formats datetime-local values and reminder button labels', () => {
    expect(toDatetimeLocalValue('not-a-date')).toBe('')
    expect(reminderButtonLabel(null)).toBe('Send reminder')
    expect(reminderButtonLabel('2026-12-24T18:00:00.000Z')).toBe('Resend reminder')
  })

  it('filters appointments by client, planned style, or notes', () => {
    const visit = { clientName: 'Millie Rose', plannedStyle: 'Chrome almond', notes: 'Prefers short length' }
    expect(appointmentMatchesQuery(visit, 'mill')).toBe(true)
    expect(appointmentMatchesQuery(visit, 'CHROME')).toBe(true)
    expect(appointmentMatchesQuery(visit, 'short')).toBe(true)
    expect(appointmentMatchesQuery(visit, 'coffin')).toBe(false)
    expect(appointmentMatchesQuery(visit, '  ')).toBe(true)
  })
})

describe('studio activity links', () => {
  it('maps every activity kind through one destination registry', () => {
    expect(Object.keys(STUDIO_ACTIVITY_DESTINATIONS).sort()).toEqual(
      [
        'appointment_completed',
        'appointment_scheduled',
        'client_added',
        'client_signed_in',
        'invite_sent',
        'reminder_sent',
        'set_saved',
      ].sort(),
    )
  })

  it('links activity rows to the matching client, set, or appointments page', () => {
    expect(studioActivityHref({ id: 'client-added-12', kind: 'client_added' })).toBe('/studio/clients/12')
    expect(studioActivityHref({ id: 'invite-sent-12', kind: 'invite_sent' })).toBe('/studio/clients/12')
    expect(studioActivityHref({ id: 'client-signed-in-12', kind: 'client_signed_in' })).toBe('/studio/clients/12')
    expect(studioActivityHref({ id: 'set-saved-4', kind: 'set_saved' })).toBe('/studio/sets/4')
    expect(studioActivityHref({ id: 'appointment-scheduled-9', kind: 'appointment_scheduled' })).toBe(
      '/studio/appointments',
    )
    expect(studioActivityHref({ id: 'appointment-completed-9', kind: 'appointment_completed' })).toBe(
      '/studio/appointments',
    )
    expect(studioActivityHref({ id: 'reminder-sent-9', kind: 'reminder_sent' })).toBe('/studio/appointments')
    expect(studioActivityHref({ id: 'sms-3', kind: 'reminder_sent', smsKind: 'reminder' })).toBe(
      '/studio/sms?kind=reminder&id=3',
    )
    expect(studioActivityHref({ id: 'sms-4', kind: 'invite_sent', smsKind: 'invite' })).toBe(
      '/studio/sms?kind=invite&id=4',
    )
    expect(
      studioActivityHref({
        id: 'sms-3',
        kind: 'reminder_sent',
        smsKind: 'reminder',
        href: '/studio/clients/5',
      }),
    ).toBe('/studio/sms?kind=reminder&id=3')
    expect(studioActivityHref({ id: 'unknown-1', kind: 'client_added' })).toBeNull()
  })
})
