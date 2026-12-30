import twilio from 'twilio'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type TestDoc = Record<string, unknown>
type TestWhere = {
  and?: TestWhere[]
  or?: TestWhere[]
  [key: string]: unknown
}

const db = vi.hoisted(() => ({
  users: [] as TestDoc[],
  messages: [] as TestDoc[],
  sets: [] as TestDoc[],
  find: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}))

vi.mock('@/lib/payload', () => ({
  getPayloadClient: async () => ({ find: db.find, create: db.create, update: db.update }),
}))

import { POST } from '../../src/app/(frontend)/api/twilio/inbound/route'

const URL = 'https://leiselrose.com/api/twilio/inbound'
const TOKEN = 'test-twilio-token'

function matches(doc: TestDoc, where: TestWhere | undefined): boolean {
  if (!where) return true
  if (where.and) return where.and.every((clause) => matches(doc, clause))
  if (where.or) return where.or.some((clause) => matches(doc, clause))
  return Object.entries(where).every(([key, condition]) => {
    if (!condition || typeof condition !== 'object') return false
    const clause = condition as { in?: unknown[]; equals?: unknown; exists?: boolean }
    if ('in' in clause) return Array.isArray(clause.in) && clause.in.includes(doc[key])
    if ('equals' in clause) return doc[key] === clause.equals
    if ('exists' in clause) return (doc[key] != null) === clause.exists
    throw new Error('Unsupported query for ' + key)
  })
}

async function post(body: string, from = '+18015551234', signed = true) {
  const params = { From: from, Body: body }
  const signature = signed ? twilio.getExpectedTwilioSignature(TOKEN, URL, params) : 'forged'
  return POST(
    new Request(URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'x-twilio-signature': signature,
      },
      body: new URLSearchParams(params),
    }),
  )
}

function addClient(extra: TestDoc = {}) {
  db.users.push({
    id: 1,
    firstName: 'Sarah',
    role: 'client',
    phone: '+18015551234',
    accountEnabled: true,
    welcomeSentAt: '2026-12-28T10:00:00.000Z',
    smsOptIn: false,
    ...extra,
  })
}

describe('Twilio inbound replies', () => {
  beforeEach(() => {
    vi.stubEnv('TWILIO_AUTH_TOKEN', TOKEN)
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://leiselrose.com')
    db.users = []
    db.messages = []
    db.sets = []
    db.find.mockReset()
    db.create.mockReset()
    db.update.mockReset()
    db.find.mockImplementation(async ({ collection, where, sort, limit }: {
      collection: string
      where?: TestWhere
      sort?: string
      limit?: number
    }) => {
      const source =
        collection === 'users' ? db.users : collection === 'sms-messages' ? db.messages : db.sets
      let docs = source.filter((doc) => matches(doc, where))
      if (sort) {
        const key = sort.slice(1)
        docs = [...docs].sort((a, b) => String(b[key]).localeCompare(String(a[key])))
      }
      return { docs: docs.slice(0, limit || docs.length) }
    })
    db.create.mockImplementation(async ({ collection, data }: { collection: string; data: TestDoc }) => {
      if (collection === 'sms-messages') db.messages.push(data)
      return { id: 99, ...data }
    })
    db.update.mockImplementation(async ({ data }: { data: TestDoc }) => data)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each(['OK', 'okay!'])('sends and logs the sign-in link for %s from an invited client', async (body) => {
    addClient()
    const response = await post(body, '801-555-1234')
    const text = await response.text()
    expect(response.status).toBe(200)
    expect(text).toContain('Hi Sarah!')
    expect(text).toContain("Here's your Leisel Rose sign-in link:")
    expect(text).toContain('https://leiselrose.com/login')
    expect(text).not.toContain('Add to Home Screen')
    expect(db.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'sms-messages',
        data: expect.objectContaining({ client: 1, toPhone: '+18015551234', kind: 'login', status: 'sent' }),
      }),
    )
    expect(db.update).not.toHaveBeenCalled()
  })

  it('sends the latest receipt to a client whose latest text was a receipt', async () => {
    addClient()
    db.messages.push({ client: 1, kind: 'receipt', status: 'sent', sentAt: '2026-12-28T12:00:00.000Z' })
    db.sets.push(
      { client: 1, completedAt: '2026-12-20', receiptShareToken: 'older' },
      { client: 1, completedAt: '2026-12-28', receiptShareToken: 'latest' },
      { client: 2, completedAt: '2026-12-29', receiptShareToken: 'someone-else' },
    )
    const text = await (await post('OK')).text()
    expect(text).toContain('https://leiselrose.com/receipt/latest')
    expect(text).not.toContain('someone-else')
    expect(db.messages.at(-1)).toMatchObject({ kind: 'receipt', client: 1 })
  })

  it('falls back to the login link when a client outside the invite flow has no receipt', async () => {
    addClient({ welcomeSentAt: null, firstSignedInAt: '2026-12-20T10:00:00.000Z' })
    expect(await (await post('OK')).text()).toContain('https://leiselrose.com/login')
  })

  it('sends a generic reply without a link to an unknown or disabled number', async () => {
    const unknown = await (await post('OK')).text()
    addClient({ accountEnabled: false })
    const disabled = await (await post('OK')).text()
    expect(unknown).toContain('Leisel Rose studio received your message.')
    expect(unknown).not.toMatch(/https?:|leiselrose\.com|\/login/)
    expect(disabled).toBe(unknown)
    expect(db.create).not.toHaveBeenCalled()
    expect(db.update).not.toHaveBeenCalled()
  })

  it('opts the client out on STOP', async () => {
    addClient({ smsOptIn: true })
    const text = await (await post('STOP')).text()
    expect(text).toContain('You are opted out')
    expect(db.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        id: 1,
        data: expect.objectContaining({ smsOptIn: false, smsOptedOutAt: expect.any(String) }),
      }),
    )
    expect(db.create).not.toHaveBeenCalled()
  })

  it.each(['START', ' unstop ', 'Yes', 'SUBSCRIBE'])(
    'opts the client back in on %s',
    async (body) => {
      addClient({ smsOptIn: false, smsOptedOutAt: '2026-12-28T11:00:00.000Z' })
      const text = await (await post(body, '801-555-1234')).text()
      expect(text).toContain("You're opted back in to Leisel Rose texts. Reply STOP to opt out.")
      expect(db.update).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'users',
          id: 1,
          data: expect.objectContaining({ smsOptIn: true, smsOptedOutAt: null }),
        }),
      )
      expect(db.create).not.toHaveBeenCalled()
    },
  )

  it('tells other inbound texts that the number only sends studio updates', async () => {
    addClient()
    const text = await (await post('See you tomorrow')).text()
    expect(text).toContain('This number only sends Leisel Rose updates. To reach Leisel, message her directly.')
    expect(text).not.toContain('Leisel Rose studio received your message.')
    expect(db.find).not.toHaveBeenCalled()
    expect(db.update).not.toHaveBeenCalled()
  })

  it('rejects an unsigned or forged request before looking up a client', async () => {
    addClient()
    const response = await post('OK', '+18015551234', false)
    expect(response.status).toBe(403)
    expect(db.find).not.toHaveBeenCalled()
  })
})
