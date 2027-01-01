import { describe, expect, it } from 'vitest'
import {
  appointmentReminderStatusLine,
  automaticReminderSendAt,
  formatReminderClock,
  isAutomaticReminderDue,
  isReminderQuietHours,
  showManualReminderButton,
} from '../../src/lib/appointment-reminders'

function denverIso(stamp: string): Date {
  return new Date(stamp)
}

describe('automatic reminder send time', () => {
  it('keeps a daytime 24 hour mark as the send time', () => {
    const scheduledFor = '2027-01-03T18:00:00.000Z'
    const sendAt = automaticReminderSendAt(scheduledFor)
    expect(sendAt?.toISOString()).toBe('2027-01-02T18:00:00.000Z')
    expect(formatReminderClock(sendAt as Date)).toBe('Sat, Jan 2 at 11:00 AM')
    expect(appointmentReminderStatusLine({
      status: 'scheduled',
      scheduledFor,
      reminderSentAt: null,
    }, denverIso('2027-01-01T18:00:00.000Z'))).toBe('Reminder sends Sat, Jan 2 at 11:00 AM')
  })

  it('moves an overnight 24 hour mark to 9:00 AM Mountain Time', () => {
    const scheduledFor = '2027-01-03T04:00:00.000Z'
    const sendAt = automaticReminderSendAt(scheduledFor)
    expect(isReminderQuietHours(new Date('2027-01-02T04:00:00.000Z'))).toBe(true)
    expect(sendAt?.toISOString()).toBe('2027-01-02T16:00:00.000Z')
    expect(formatReminderClock(sendAt as Date)).toBe('Sat, Jan 2 at 9:00 AM')
  })

  it('moves an 8 PM Mountain 24 hour mark to the next 9:00 AM', () => {
    const scheduledFor = '2027-01-03T03:00:00.000Z'
    const sendAt = automaticReminderSendAt(scheduledFor)
    expect(isReminderQuietHours(new Date('2027-01-02T03:00:00.000Z'))).toBe(true)
    expect(sendAt?.toISOString()).toBe('2027-01-02T16:00:00.000Z')
    expect(formatReminderClock(sendAt as Date)).toBe('Sat, Jan 2 at 9:00 AM')
  })

  it('treats 8 PM through 8:59 AM Mountain as quiet hours', () => {
    expect(isReminderQuietHours(new Date('2027-01-02T02:59:00.000Z'))).toBe(false)
    expect(isReminderQuietHours(new Date('2027-01-02T03:00:00.000Z'))).toBe(true)
    expect(isReminderQuietHours(new Date('2027-01-02T15:59:00.000Z'))).toBe(true)
    expect(isReminderQuietHours(new Date('2027-01-02T16:00:00.000Z'))).toBe(false)
  })
})

describe('automatic reminder selection window', () => {
  const appointment = {
    status: 'scheduled',
    scheduledFor: '2027-01-03T18:00:00.000Z',
    reminderSentAt: null,
  }

  it('waits until the shared send time and stays at least 2 hours before the visit', () => {
    expect(isAutomaticReminderDue(appointment, new Date('2027-01-02T17:59:00.000Z'))).toBe(false)
    expect(isAutomaticReminderDue(appointment, new Date('2027-01-02T18:00:00.000Z'))).toBe(true)
    expect(isAutomaticReminderDue(appointment, new Date('2027-01-03T16:00:00.000Z'))).toBe(true)
    expect(isAutomaticReminderDue(appointment, new Date('2027-01-03T16:00:01.000Z'))).toBe(false)
  })

  it('does not send during quiet hours even after the 24 hour mark', () => {
    const overnight = {
      status: 'scheduled',
      scheduledFor: '2027-01-03T04:00:00.000Z',
      reminderSentAt: null,
    }
    expect(isAutomaticReminderDue(overnight, new Date('2027-01-02T04:00:00.000Z'))).toBe(false)
    expect(isAutomaticReminderDue(overnight, new Date('2027-01-02T15:00:00.000Z'))).toBe(false)
    expect(isAutomaticReminderDue(overnight, new Date('2027-01-02T16:00:00.000Z'))).toBe(true)
  })

  it('skips canceled, completed, past, and already reminded visits', () => {
    const now = new Date('2027-01-02T18:00:00.000Z')
    expect(isAutomaticReminderDue({ ...appointment, status: 'canceled' }, now)).toBe(false)
    expect(isAutomaticReminderDue({ ...appointment, status: 'completed' }, now)).toBe(false)
    expect(isAutomaticReminderDue({ ...appointment, reminderSentAt: '2027-01-02T18:00:00.000Z' }, now)).toBe(false)
    expect(isAutomaticReminderDue({
      ...appointment,
      scheduledFor: '2027-01-02T17:00:00.000Z',
    }, now)).toBe(false)
  })
})

describe('manual reminder button visibility', () => {
  const appointment = {
    status: 'scheduled',
    scheduledFor: '2027-01-03T18:00:00.000Z',
    reminderSentAt: null,
  }

  it('shows Send reminder only inside 24 hours when none has been sent', () => {
    expect(showManualReminderButton(appointment, new Date('2027-01-02T17:59:00.000Z'))).toBe(false)
    expect(showManualReminderButton(appointment, new Date('2027-01-02T18:00:00.000Z'))).toBe(true)
    expect(showManualReminderButton(appointment, new Date('2027-01-03T17:00:00.000Z'))).toBe(true)
    expect(showManualReminderButton({
      ...appointment,
      reminderSentAt: '2027-01-02T18:05:00.000Z',
    }, new Date('2027-01-02T19:00:00.000Z'))).toBe(false)
  })

  it('hides the button for canceled, completed, and past visits', () => {
    const now = new Date('2027-01-03T12:00:00.000Z')
    expect(showManualReminderButton({ ...appointment, status: 'canceled' }, now)).toBe(false)
    expect(showManualReminderButton({ ...appointment, status: 'completed' }, now)).toBe(false)
    expect(showManualReminderButton({
      ...appointment,
      scheduledFor: '2027-01-03T11:00:00.000Z',
    }, now)).toBe(false)
  })

  it('shows the sent clock after a reminder goes out', () => {
    expect(appointmentReminderStatusLine({
      ...appointment,
      reminderSentAt: '2027-01-02T16:00:00.000Z',
    })).toBe('Reminder sent Sat, Jan 2 at 9:00 AM')
  })
})
