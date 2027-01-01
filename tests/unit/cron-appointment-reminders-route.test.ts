import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reminderSmsBody } from '../../src/lib/sms-templates'

const getPayloadClient = vi.fn()
const sendStudioSms = vi.fn()
const execute = vi.fn()

vi.mock('@/lib/payload', () => ({
  getPayloadClient,
}))

vi.mock('@/lib/sms', () => ({
  sendStudioSms,
}))

const { GET, POST } = await import('../../src/app/(frontend)/api/cron/appointment-reminders/route')

const dueAppointment = {
  id: 44,
  status: 'scheduled',
  scheduledFor: '2027-01-03T18:00:00.000Z',
  reminderSentAt: null,
  client: {
    id: 12,
    firstName: 'Avery',
    lastName: 'Stone',
    displayName: 'Avery Stone',
    phone: '+18015551234',
    smsOptIn: true,
    smsOptedOutAt: null,
  },
}

function mockPayload(docs: unknown[] = [dueAppointment]) {
  return {
    find: vi.fn(async () => ({ docs })),
    db: { drizzle: { execute } },
  }
}

describe('automatic appointment reminder cron', () => {
  const originalCron = process.env.CRON_SECRET
  const originalVercel = process.env.VERCEL_ENV

  beforeEach(() => {
    process.env.CRON_SECRET = 'cron-secret-for-tests'
    process.env.VERCEL_ENV = 'production'
    getPayloadClient.mockReset()
    sendStudioSms.mockReset()
    execute.mockReset()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-02T18:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
    if (originalCron === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = originalCron
    if (originalVercel === undefined) delete process.env.VERCEL_ENV
    else process.env.VERCEL_ENV = originalVercel
  })

  it('rejects cron calls without the shared secret', async () => {
    const denied = await GET(new Request('http://localhost/api/cron/appointment-reminders'))
    expect(denied.status).toBe(401)
    expect(getPayloadClient).not.toHaveBeenCalled()
    expect(sendStudioSms).not.toHaveBeenCalled()
  })

  it('does not send from preview deployments', async () => {
    process.env.VERCEL_ENV = 'preview'
    getPayloadClient.mockResolvedValue(mockPayload())
    const response = await GET(
      new Request('http://localhost/api/cron/appointment-reminders', {
        headers: { authorization: 'Bearer cron-secret-for-tests' },
      }),
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ skipped: true, reason: 'production_only' })
    expect(sendStudioSms).not.toHaveBeenCalled()
  })

  it('claims a due appointment and sends the same reminder template', async () => {
    const payload = mockPayload()
    getPayloadClient.mockResolvedValue(payload)
    execute.mockResolvedValue({ rows: [{ id: 44 }] })
    sendStudioSms.mockResolvedValue({ status: 'sent', id: 9 })

    const response = await POST(
      new Request('http://localhost/api/cron/appointment-reminders', {
        method: 'POST',
        headers: { authorization: 'Bearer cron-secret-for-tests' },
      }),
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ skipped: false, sent: 1, claimed: 1 })
    expect(sendStudioSms).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'reminder',
      automatic: true,
      body: reminderSmsBody(dueAppointment.scheduledFor, {
        firstName: 'Avery',
        lastName: 'Stone',
        displayName: 'Avery Stone',
      }),
    }))
    expect(execute).toHaveBeenCalled()
  })

  it('does not send when another run already claimed the row', async () => {
    getPayloadClient.mockResolvedValue(mockPayload())
    execute.mockResolvedValue({ rows: [] })

    const response = await GET(
      new Request('http://localhost/api/cron/appointment-reminders', {
        headers: { authorization: 'Bearer cron-secret-for-tests' },
      }),
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ sent: 0, claimed: 0 })
    expect(sendStudioSms).not.toHaveBeenCalled()
  })

  it('skips opted-out clients without claiming the appointment', async () => {
    getPayloadClient.mockResolvedValue(mockPayload([{
      ...dueAppointment,
      client: { ...dueAppointment.client, smsOptIn: false, smsOptedOutAt: '2027-01-01T00:00:00.000Z' },
    }]))

    const response = await GET(
      new Request('http://localhost/api/cron/appointment-reminders', {
        headers: { authorization: 'Bearer cron-secret-for-tests' },
      }),
    )
    expect(await response.json()).toMatchObject({ skippedOptOut: 1, sent: 0 })
    expect(execute).not.toHaveBeenCalled()
    expect(sendStudioSms).not.toHaveBeenCalled()
  })

  it('schedules the reminder job hourly in vercel.json', () => {
    const vercel = readFileSync(path.resolve(__dirname, '../../vercel.json'), 'utf8')
    expect(vercel).toContain('/api/cron/appointment-reminders')
    expect(vercel).toContain('0 * * * *')
  })
})
