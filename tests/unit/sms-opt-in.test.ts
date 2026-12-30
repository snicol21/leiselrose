import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import type { User } from '../../src/payload-types'
import {
  CLIENT_SMS_OPT_IN_BACKFILL_SQL,
  backfillClientSmsOptIn,
  clientEligibleForSmsOptInBackfill,
  persistClientSmsOptInUnlessStopped,
  persistSmsOptInAfterSuccessfulSend,
  smsSendSucceeded,
} from '../../src/lib/sms-opt-in'
import { STARTUP_SCHEMA_STATEMENTS } from '../../src/lib/schema'

const sendStudioSmsMock = vi.hoisted(() => vi.fn())

vi.mock('../../src/lib/sms', () => ({
  sendStudioSms: sendStudioSmsMock,
}))

import { sendWelcomeText } from '../../src/lib/client-invites'
import { enableAndSendWelcomeInvite } from '../../src/lib/welcome'
import { hashLoginCode, verifyEmailLoginCode, verifyLoginCode } from '../../src/lib/otp'

const ROOT = path.resolve(__dirname, '../..')
const LOG_SET_FORM = readFileSync(path.join(ROOT, 'src/components/LogSetForm.tsx'), 'utf8')

function mockPayload(user: Partial<User> = {}): Payload & { update: ReturnType<typeof vi.fn> } {
  const update = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
    id: 4,
    smsOptIn: false,
    smsOptedOutAt: null,
    ...user,
    ...data,
  }))
  return {
    update,
    find: vi.fn(),
    create: vi.fn(),
  } as unknown as Payload & { update: ReturnType<typeof vi.fn> }
}

const invitedClient = {
  id: 4,
  phone: '+18015551234',
  smsOptIn: false,
  smsOptedOutAt: null,
  firstName: 'Elle',
  lastName: 'Long',
  displayName: 'Elle Long',
  email: 'elle@example.com',
  role: 'client',
  accountEnabled: true,
} as User

describe('SMS opt-in persistence', () => {
  beforeEach(() => {
    sendStudioSmsMock.mockReset()
    sendStudioSmsMock.mockResolvedValue({ status: 'dry_run', id: 1 })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('treats sent and dry-run invite deliveries as success', () => {
    expect(smsSendSucceeded('sent')).toBe(true)
    expect(smsSendSucceeded('dry_run')).toBe(true)
    expect(smsSendSucceeded('failed')).toBe(false)
    expect(smsSendSucceeded('skipped_opt_out')).toBe(false)
  })

  it('sets smsOptIn after a successful welcome invite unless the client replied STOP', async () => {
    const payload = mockPayload()
    await enableAndSendWelcomeInvite({ payload, client: invitedClient })
    expect(payload.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        id: 4,
        data: expect.objectContaining({ smsOptIn: true }),
      }),
    )

    const stopped = mockPayload()
    await enableAndSendWelcomeInvite({
      payload: stopped,
      client: { ...invitedClient, smsOptedOutAt: '2026-12-01T00:00:00.000Z' },
    })
    expect(stopped.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ smsOptIn: true }),
      }),
    )
  })

  it('does not opt in when the welcome invite send fails', async () => {
    sendStudioSmsMock.mockResolvedValue({ status: 'failed', error: 'Could not send' })
    const payload = mockPayload()
    await enableAndSendWelcomeInvite({ payload, client: invitedClient })
    expect(payload.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ smsOptIn: true }),
      }),
    )
  })

  it('sets smsOptIn after a successful Studio invite resend unless STOP is set', async () => {
    const payload = mockPayload()
    await sendWelcomeText({ payload, client: invitedClient, sendSms: true })
    expect(sendStudioSmsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        client: expect.objectContaining({ smsOptIn: true }),
      }),
    )
    expect(payload.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { smsOptIn: true },
      }),
    )

    const stopped = mockPayload()
    sendStudioSmsMock.mockResolvedValue({ status: 'skipped_opt_out' })
    await sendWelcomeText({
      payload: stopped,
      client: { ...invitedClient, smsOptedOutAt: '2026-12-01T00:00:00.000Z' },
      sendSms: true,
    })
    expect(stopped.update).not.toHaveBeenCalled()
  })

  it('sets smsOptIn after a successful SMS code sign-in unless STOP is set', async () => {
    const code = '123456'
    const payload = {
      find: vi.fn(async ({ collection }: { collection: string }) => {
        if (collection === 'users') {
          return { docs: [invitedClient] }
        }
        return {
          docs: [
            {
              id: 9,
              codeHash: hashLoginCode(code),
              expiresAt: new Date(Date.now() + 60_000).toISOString(),
              attempts: 0,
            },
          ],
        }
      }),
      update: vi.fn(async ({ collection, data }: { collection: string; data: Record<string, unknown> }) => {
        if (collection === 'users') return { ...invitedClient, ...data }
        return { id: 9, ...data }
      }),
    } as unknown as Payload

    const verified = await verifyLoginCode(payload, invitedClient.phone || '', code)
    expect(verified.ok).toBe(true)
    if (verified.ok) expect(verified.user.smsOptIn).toBe(true)
    expect(payload.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        id: 4,
        data: { smsOptIn: true },
      }),
    )

    const stoppedClient = { ...invitedClient, smsOptedOutAt: '2026-12-01T00:00:00.000Z' }
    const stopped = {
      find: vi.fn(async ({ collection }: { collection: string }) => {
        if (collection === 'users') return { docs: [stoppedClient] }
        return {
          docs: [
            {
              id: 10,
              codeHash: hashLoginCode(code),
              expiresAt: new Date(Date.now() + 60_000).toISOString(),
              attempts: 0,
            },
          ],
        }
      }),
      update: vi.fn(async ({ collection, data }: { collection: string; data: Record<string, unknown> }) => {
        if (collection === 'users') return { ...stoppedClient, ...data }
        return { id: 10, ...data }
      }),
    } as unknown as Payload
    const stoppedResult = await verifyLoginCode(stopped, invitedClient.phone || '', code)
    expect(stoppedResult.ok).toBe(true)
    if (stoppedResult.ok) expect(stoppedResult.user.smsOptIn).toBe(false)
    expect(stopped.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: { smsOptIn: true },
      }),
    )
  })

  it('does not opt in after a failed SMS code or an email code sign-in', async () => {
    const payload = {
      find: vi.fn(async ({ collection }: { collection: string }) => {
        if (collection === 'users') return { docs: [invitedClient] }
        return {
          docs: [
            {
              id: 9,
              codeHash: hashLoginCode('123456'),
              expiresAt: new Date(Date.now() + 60_000).toISOString(),
              attempts: 0,
            },
          ],
        }
      }),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ ...invitedClient, ...data })),
    } as unknown as Payload

    const failed = await verifyLoginCode(payload, invitedClient.phone || '', '000000')
    expect(failed.ok).toBe(false)
    expect(payload.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: { smsOptIn: true },
      }),
    )

    const emailClient = { ...invitedClient, email: 'elle@example.com' }
    const emailPayload = {
      find: vi.fn(async ({ collection }: { collection: string }) => {
        if (collection === 'users') return { docs: [emailClient] }
        return {
          docs: [
            {
              id: 11,
              codeHash: hashLoginCode('123456'),
              expiresAt: new Date(Date.now() + 60_000).toISOString(),
              attempts: 0,
            },
          ],
        }
      }),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ ...emailClient, ...data })),
    } as unknown as Payload
    const emailResult = await verifyEmailLoginCode(emailPayload, 'elle@example.com', '123456')
    expect(emailResult.ok).toBe(true)
    expect(emailPayload.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: { smsOptIn: true },
      }),
    )
  })

  it('never writes smsOptIn true over a STOP timestamp', async () => {
    const payload = mockPayload()
    await expect(
      persistClientSmsOptInUnlessStopped(payload, {
        id: 4,
        smsOptIn: false,
        smsOptedOutAt: '2026-12-01T00:00:00.000Z',
      }),
    ).resolves.toBe(false)
    await expect(
      persistSmsOptInAfterSuccessfulSend(
        payload,
        { id: 4, smsOptIn: false, smsOptedOutAt: '2026-12-01T00:00:00.000Z' },
        'sent',
      ),
    ).resolves.toBe(false)
    expect(payload.update).not.toHaveBeenCalled()
  })
})

describe('SMS opt-in backfill', () => {
  it('selects invited client rows with a phone and no STOP, and skips admins', () => {
    expect(
      clientEligibleForSmsOptInBackfill({
        role: 'client',
        phone: '+18015551234',
        accountEnabled: true,
        smsOptIn: false,
        smsOptedOutAt: null,
      }),
    ).toBe(true)
    expect(
      clientEligibleForSmsOptInBackfill({
        role: 'client',
        phone: '+18015551234',
        accountEnabled: false,
        welcomeSentAt: '2026-12-20T00:00:00.000Z',
        smsOptIn: false,
      }),
    ).toBe(true)
    expect(
      clientEligibleForSmsOptInBackfill({
        role: 'admin',
        phone: '+18015551234',
        accountEnabled: true,
        smsOptIn: false,
      }),
    ).toBe(false)
    expect(
      clientEligibleForSmsOptInBackfill({
        role: 'client',
        phone: '+18015551234',
        accountEnabled: true,
        smsOptIn: false,
        smsOptedOutAt: '2026-12-01T00:00:00.000Z',
      }),
    ).toBe(false)
    expect(
      clientEligibleForSmsOptInBackfill({
        role: 'client',
        phone: '',
        accountEnabled: true,
        smsOptIn: false,
      }),
    ).toBe(false)
    expect(
      clientEligibleForSmsOptInBackfill({
        role: 'client',
        phone: '+18015551234',
        accountEnabled: false,
        welcomeSentAt: null,
        smsOptIn: false,
      }),
    ).toBe(false)
    expect(
      clientEligibleForSmsOptInBackfill({
        role: 'client',
        phone: '+18015551234',
        accountEnabled: true,
        smsOptIn: true,
      }),
    ).toBe(false)
  })

  it('updates only eligible client rows and stays idempotent', async () => {
    const users = [
      {
        id: 4,
        role: 'client',
        phone: '+18015551234',
        accountEnabled: true,
        welcomeSentAt: '2026-12-20T00:00:00.000Z',
        smsOptIn: false,
        smsOptedOutAt: null,
      },
      {
        id: 1,
        role: 'admin',
        phone: '+15555550100',
        accountEnabled: true,
        smsOptIn: false,
        smsOptedOutAt: null,
      },
      {
        id: 8,
        role: 'client',
        phone: '+18015550008',
        accountEnabled: true,
        smsOptIn: false,
        smsOptedOutAt: '2026-12-01T00:00:00.000Z',
      },
    ]
    const payload = {
      find: vi.fn(async () => ({ docs: users, hasNextPage: false })),
      update: vi.fn(async ({ id, data }: { id: number; data: { smsOptIn: boolean } }) => {
        const user = users.find((row) => row.id === id)
        if (user) user.smsOptIn = data.smsOptIn
        return user
      }),
    } as unknown as Payload

    await expect(backfillClientSmsOptIn(payload)).resolves.toEqual({
      scanned: 3,
      updated: 1,
      skipped: 2,
    })
    expect(users[0]?.smsOptIn).toBe(true)
    expect(users[1]?.smsOptIn).toBe(false)
    expect(users[2]?.smsOptIn).toBe(false)

    await expect(backfillClientSmsOptIn(payload)).resolves.toEqual({
      scanned: 3,
      updated: 0,
      skipped: 3,
    })
  })

  it('runs the same idempotent SQL on production startup', () => {
    expect(STARTUP_SCHEMA_STATEMENTS).toContain(CLIENT_SMS_OPT_IN_BACKFILL_SQL)
    expect(CLIENT_SMS_OPT_IN_BACKFILL_SQL).toContain(`"role" = 'client'`)
    expect(CLIENT_SMS_OPT_IN_BACKFILL_SQL).toContain('"sms_opted_out_at" IS NULL')
    expect(CLIENT_SMS_OPT_IN_BACKFILL_SQL).toContain('COALESCE("sms_opt_in", false) = false')
    expect(CLIENT_SMS_OPT_IN_BACKFILL_SQL).not.toContain(`"role" = 'admin'`)
  })
})

describe('Add set receipt checkbox', () => {
  it('stays unchecked by default so receipts remain a manual send', () => {
    expect(LOG_SET_FORM).toContain('const [sendReceiptSms, setSendReceiptSms] = useState(false)')
    expect(LOG_SET_FORM).toContain('Send receipt SMS')
    expect(LOG_SET_FORM).not.toContain('useState(true)')
  })
})
