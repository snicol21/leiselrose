import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  generateReferralCode,
  isReferralCode,
  REFERRAL_CODE_ALPHABET,
  REFERRAL_CODE_LENGTH,
} from '../../src/lib/referral-code'
import { referralAdminSmsBody } from '../../src/lib/sms-templates'
import {
  allowReferralIp,
  approveReferral,
  declineReferral,
  parseReferralSubmission,
  REFERRAL_EXISTING_CLIENT_MESSAGE,
  REFERRAL_IP_BURST_LIMIT,
  REFERRAL_MAX_PENDING_PER_REFERRER,
  REFERRAL_SENT_MESSAGE,
  resetReferralIpLimits,
  submitReferral,
} from '../../src/lib/referrals'
import {
  referralInviteEyebrow,
  referralInviteTitle,
  referralShareUrl,
  REFERRAL_INVITE_DESCRIPTION,
} from '../../src/lib/referral-share'

const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL

type Doc = Record<string, unknown> & { id: number }

function createMemoryPayload(seed?: {
  users?: Doc[]
  referrals?: Doc[]
}) {
  const users = [...(seed?.users || [])]
  const referrals = [...(seed?.referrals || [])]
  const sms: Doc[] = []
  let nextUserId = users.reduce((max, user) => Math.max(max, user.id), 0) + 1
  let nextReferralId = referrals.reduce((max, referral) => Math.max(max, referral.id), 0) + 1
  let nextSmsId = 1

  function matches(doc: Doc, where: unknown): boolean {
    if (!where || typeof where !== 'object') return true
    const clause = where as Record<string, unknown>
    if (Array.isArray(clause.and)) return clause.and.every((item) => matches(doc, item))
    if (Array.isArray(clause.or)) return clause.or.some((item) => matches(doc, item))
    return Object.entries(clause).every(([field, condition]) => {
      if (!condition || typeof condition !== 'object') return true
      const equals = (condition as { equals?: unknown }).equals
      if (equals !== undefined) {
        const value = doc[field]
        if (value && typeof value === 'object' && 'id' in (value as Doc)) {
          return (value as Doc).id === equals
        }
        return value === equals
      }
      return true
    })
  }

  const payload = {
    find: async ({ collection, where }: { collection: string; where?: unknown }) => {
      const source = collection === 'users' ? users : collection === 'referrals' ? referrals : sms
      const docs = source.filter((doc) => matches(doc, where))
      return { docs, totalDocs: docs.length }
    },
    count: async ({ collection, where }: { collection: string; where?: unknown }) => {
      const source = collection === 'users' ? users : collection === 'referrals' ? referrals : sms
      return { totalDocs: source.filter((doc) => matches(doc, where)).length }
    },
    findByID: async ({ collection, id }: { collection: string; id: string | number }) => {
      const source = collection === 'users' ? users : referrals
      const doc = source.find((item) => item.id === Number(id))
      if (!doc) throw new Error('Not found')
      return doc
    },
    create: async ({ collection, data }: { collection: string; data: Doc }) => {
      if (collection === 'users') {
        const created = { ...data, id: nextUserId }
        nextUserId += 1
        users.push(created)
        return created
      }
      if (collection === 'referrals') {
        const created = {
          ...data,
          id: nextReferralId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }
        nextReferralId += 1
        referrals.push(created)
        return created
      }
      const created = { ...data, id: nextSmsId }
      nextSmsId += 1
      sms.push(created)
      return created
    },
    update: async ({
      collection,
      id,
      data,
    }: {
      collection: string
      id: string | number
      data: Doc
    }) => {
      const source = collection === 'users' ? users : referrals
      const doc = source.find((item) => item.id === Number(id))
      if (!doc) throw new Error('Not found')
      Object.assign(doc, data)
      return doc
    },
  }

  return { payload, users, referrals, sms }
}

describe('referral codes', () => {
  it('creates 8 character codes without ambiguous glyphs', () => {
    const codes = Array.from({ length: 40 }, () => generateReferralCode())
    for (const code of codes) {
      expect(code).toHaveLength(REFERRAL_CODE_LENGTH)
      expect(isReferralCode(code)).toBe(true)
      expect(code).toMatch(/^[23456789abcdefghijkmnpqrstuvwxyz]+$/)
      expect(code).not.toMatch(/[01ol]/)
    }
    expect(REFERRAL_CODE_ALPHABET).not.toMatch(/[01ol]/)
    expect(isReferralCode('abc')).toBe(false)
    expect(isReferralCode('abcd1234')).toBe(false)
  })

  it('builds a public referral URL from the code', () => {
    expect(referralShareUrl('Ab23Cd34')).toBe('https://leiselrose.com/refer/ab23cd34')
  })

  it('writes warm invite preview copy without leaking extra names', () => {
    expect(referralInviteTitle('Avery')).toBe('Avery invited you to Leisel Rose')
    expect(referralInviteEyebrow('Avery')).toBe('PERSONAL INVITE FROM AVERY')
    expect(REFERRAL_INVITE_DESCRIPTION).toBe("Request a spot on Leisel's private nail client list.")
    expect(referralInviteTitle('Avery').includes('\u2014')).toBe(false)
  })
})

describe('referral admin SMS', () => {
  afterEach(() => {
    if (ORIGINAL_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL
  })

  it('greets the admin and links to Studio clients', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://leiselrose.com'
    expect(
      referralAdminSmsBody({
        admin: { firstName: 'Leisel' },
        referrerName: 'Sarah Lane',
        friendName: 'Maya Chen',
      }),
    ).toBe(
      'Hi Leisel! Sarah Lane referred Maya Chen to Leisel Rose. Review it in Studio: https://leiselrose.com/studio/clients',
    )
    expect(
      referralAdminSmsBody({
        admin: { firstName: 'Leisel' },
        referrerName: 'Sarah Lane',
        friendName: 'Maya Chen',
      }).endsWith('https://leiselrose.com/studio/clients'),
    ).toBe(true)
  })

  it('falls back to a blank greeting and never includes a free-text note', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://leiselrose.com'
    const body = referralAdminSmsBody({
      admin: { firstName: '  ', displayName: '' },
      referrerName: 'Sarah',
      friendName: 'Maya',
    })
    expect(body).toBe(
      'Hi! Sarah referred Maya to Leisel Rose. Review it in Studio: https://leiselrose.com/studio/clients',
    )
    expect(body).not.toContain('note')
    expect(body.includes('\u2014')).toBe(false)
  })
})

describe('referral submission validation', () => {
  afterEach(() => {
    resetReferralIpLimits()
  })

  it('rejects missing names, invalid phones, and inactive codes', () => {
    expect(parseReferralSubmission({ code: 'nope', firstName: 'Maya', phone: '8015551234' }).ok).toBe(false)
    expect(parseReferralSubmission({ code: 'ab23cd34', firstName: '', phone: '8015551234' })).toEqual({
      ok: false,
      error: 'First name is required.',
    })
    expect(parseReferralSubmission({ code: 'ab23cd34', firstName: 'Maya', phone: '123' })).toEqual({
      ok: false,
      error: 'Enter a valid phone number.',
    })
  })

  it('treats a filled honeypot as a quiet success path', () => {
    const parsed = parseReferralSubmission({
      code: 'ab23cd34',
      firstName: 'Maya',
      phone: '8015551234',
      website: 'https://spam.test',
    })
    expect(parsed.ok).toBe(true)
    if (parsed.ok) expect(parsed.data.honeypot).toBe(true)
  })

  it('normalizes a valid request and keeps notes optional', () => {
    const parsed = parseReferralSubmission({
      code: 'AB23CD34',
      firstName: ' Maya ',
      lastName: ' Chen ',
      phone: '(801) 555-1234',
      note: '  Loves chrome  ',
    })
    expect(parsed).toEqual({
      ok: true,
      data: {
        code: 'ab23cd34',
        firstName: 'Maya',
        lastName: 'Chen',
        phone: '+18015551234',
        note: 'Loves chrome',
        honeypot: false,
      },
    })
  })

  it('limits referral bursts by IP', () => {
    resetReferralIpLimits()
    for (let index = 0; index < REFERRAL_IP_BURST_LIMIT; index += 1) {
      expect(allowReferralIp('203.0.113.10')).toBe(true)
    }
    expect(allowReferralIp('203.0.113.10')).toBe(false)
    expect(allowReferralIp('203.0.113.11')).toBe(true)
  })
})

describe('referral submit, approve, and decline', () => {
  afterEach(() => {
    resetReferralIpLimits()
    vi.restoreAllMocks()
  })

  const referrer = {
    id: 2,
    firstName: 'Sarah',
    lastName: 'Lane',
    displayName: 'Sarah Lane',
    role: 'client',
    referralCode: 'ab23cd34',
    phone: '+18015550002',
  }
  const admin = {
    id: 1,
    firstName: 'Leisel',
    displayName: 'Leisel',
    role: 'admin',
    phone: '+15555550100',
    smsOptIn: true,
  }

  it('creates a pending referral without creating a client account', async () => {
    const memory = createMemoryPayload({ users: [admin, referrer] })
    const result = await submitReferral({
      payload: memory.payload as never,
      ip: '203.0.113.20',
      input: {
        code: 'ab23cd34',
        firstName: 'Maya',
        lastName: 'Chen',
        phone: '8015551299',
        note: 'Met at school',
      },
    })
    expect(result).toEqual({ ok: true, message: REFERRAL_SENT_MESSAGE })
    expect(memory.users).toHaveLength(2)
    expect(memory.referrals).toHaveLength(1)
    expect(memory.referrals[0]).toMatchObject({
      firstName: 'Maya',
      lastName: 'Chen',
      phone: '+18015551299',
      status: 'pending',
      referrer: 2,
    })
  })

  it('does not create a referral when the honeypot is filled', async () => {
    const memory = createMemoryPayload({ users: [admin, referrer] })
    const result = await submitReferral({
      payload: memory.payload as never,
      ip: '203.0.113.21',
      input: {
        code: 'ab23cd34',
        firstName: 'Bot',
        phone: '8015551200',
        website: 'https://spam.test',
      },
    })
    expect(result.ok).toBe(true)
    expect(memory.referrals).toHaveLength(0)
    expect(memory.users).toHaveLength(2)
  })

  it('blocks duplicate pending phones and existing clients', async () => {
    const memory = createMemoryPayload({
      users: [admin, referrer, { id: 3, phone: '+18015551234', displayName: 'Existing', role: 'client' }],
      referrals: [
        {
          id: 9,
          referrer: 2,
          firstName: 'Pending',
          phone: '+18015550009',
          status: 'pending',
        },
      ],
    })

    await expect(
      submitReferral({
        payload: memory.payload as never,
        ip: '203.0.113.22',
        input: { code: 'ab23cd34', firstName: 'Maya', phone: '8015551234' },
      }),
    ).resolves.toEqual({ ok: false, error: REFERRAL_EXISTING_CLIENT_MESSAGE, status: 409 })

    await expect(
      submitReferral({
        payload: memory.payload as never,
        ip: '203.0.113.23',
        input: { code: 'ab23cd34', firstName: 'Maya', phone: '8015550009' },
      }),
    ).resolves.toMatchObject({ ok: false, status: 409 })
  })

  it('caps pending referrals per referrer', async () => {
    const pending = Array.from({ length: REFERRAL_MAX_PENDING_PER_REFERRER }, (_, index) => ({
      id: index + 1,
      referrer: 2,
      firstName: `Friend${index}`,
      phone: `+1801555010${index}`,
      status: 'pending',
    }))
    const memory = createMemoryPayload({ users: [admin, referrer], referrals: pending })
    await expect(
      submitReferral({
        payload: memory.payload as never,
        ip: '203.0.113.24',
        input: { code: 'ab23cd34', firstName: 'Maya', phone: '8015551299' },
      }),
    ).resolves.toMatchObject({ ok: false, status: 429 })
    expect(memory.referrals).toHaveLength(REFERRAL_MAX_PENDING_PER_REFERRER)
  })

  it('approves a pending referral into an enabled client and declines without creating one', async () => {
    const memory = createMemoryPayload({
      users: [admin, referrer],
      referrals: [
        {
          id: 4,
          referrer: 2,
          firstName: 'Maya',
          lastName: 'Chen',
          phone: '+18015551299',
          status: 'pending',
        },
        {
          id: 5,
          referrer: 2,
          firstName: 'Noor',
          phone: '+18015551298',
          status: 'pending',
        },
      ],
    })

    const approved = await approveReferral({
      payload: memory.payload as never,
      referralId: 4,
      reviewer: admin as never,
    })
    expect(approved.ok).toBe(true)
    expect(memory.users).toHaveLength(3)
    expect(memory.users[2]).toMatchObject({
      firstName: 'Maya',
      lastName: 'Chen',
      phone: '+18015551299',
      role: 'client',
      smsOptIn: true,
      accountEnabled: true,
      referredBy: 2,
    })
    expect(memory.referrals[0]).toMatchObject({
      status: 'approved',
      createdClient: 3,
      reviewedBy: 1,
    })

    const declined = await declineReferral({
      payload: memory.payload as never,
      referralId: 5,
      reviewer: admin as never,
    })
    expect(declined).toEqual({ ok: true, message: 'Referral declined.' })
    expect(memory.users).toHaveLength(3)
    expect(memory.referrals[1]).toMatchObject({
      status: 'declined',
      reviewedBy: 1,
    })
  })
})
