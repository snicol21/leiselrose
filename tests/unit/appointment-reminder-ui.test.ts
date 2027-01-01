import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/studio/appointments',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('../../src/components/ToastProvider', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}))

import { AppointmentsManager } from '../../src/components/AppointmentsManager'

const upcoming = {
  id: 1,
  clientId: 2,
  clientName: 'Avery Stone',
  scheduledFor: '2027-01-03T18:00:00.000Z',
  plannedStyle: 'Soft chrome',
  status: 'scheduled' as const,
  reminderSentAt: null,
  notes: null,
  nailSet: null,
}

describe('studio appointment reminder UI', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the automatic send clock and hides Send reminder more than 24 hours out', () => {
    vi.setSystemTime(new Date('2027-01-01T18:00:00.000Z'))
    const html = renderToStaticMarkup(
      createElement(AppointmentsManager, {
        clients: [],
        appointments: [upcoming],
        sets: [],
        loaded: true,
      }),
    )
    expect(html).toContain('Reminder sends Sat, Jan 2 at 11:00 AM')
    expect(html).toContain('href="/studio/clients/2"')
    expect(html).toContain('appointment-client-link')
    expect(html).not.toContain('Send reminder')
    expect(html).not.toContain('Resend reminder')
  })

  it('keeps the client name as plain text when the appointment has no linked client', () => {
    vi.setSystemTime(new Date('2027-01-01T18:00:00.000Z'))
    const html = renderToStaticMarkup(
      createElement(AppointmentsManager, {
        clients: [],
        appointments: [{ ...upcoming, clientId: 0 }],
        sets: [],
        loaded: true,
      }),
    )
    expect(html).toContain('Avery Stone')
    expect(html).not.toContain('href="/studio/clients/')
    expect(html).not.toContain('appointment-client-link')
  })

  it('shows the fallback Send reminder button inside 24 hours when none was sent', () => {
    vi.setSystemTime(new Date('2027-01-02T18:30:00.000Z'))
    const html = renderToStaticMarkup(
      createElement(AppointmentsManager, {
        clients: [],
        appointments: [upcoming],
        sets: [],
        loaded: true,
      }),
    )
    expect(html).toContain('Reminder sends Sat, Jan 2 at 11:00 AM')
    expect(html).toContain('Send reminder')
    expect(html).not.toContain('Resend reminder')
  })

  it('shows the sent clock and hides the reminder button after a send', () => {
    vi.setSystemTime(new Date('2027-01-02T19:00:00.000Z'))
    const html = renderToStaticMarkup(
      createElement(AppointmentsManager, {
        clients: [],
        appointments: [{ ...upcoming, reminderSentAt: '2027-01-02T18:05:00.000Z' }],
        sets: [],
        loaded: true,
      }),
    )
    expect(html).toContain('Reminder sent Sat, Jan 2 at 11:05 AM')
    expect(html).not.toContain('Send reminder')
    expect(html).not.toContain('Resend reminder')
  })
})
