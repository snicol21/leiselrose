import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'
import { getStudioSmsLogPage } from '../../src/lib/studio-sms-query'

const hasDb = Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET)

describe.skipIf(!hasDb)('studio SMS activity log pagination', () => {
  let payload: Payload
  const createdIds: number[] = []
  const stamp = Date.now()
  const marker = `sms-page-${stamp}`

  beforeAll(async () => {
    payload = await getPayload({ config })
    for (let index = 0; index < 25; index += 1) {
      const created = await payload.create({
        collection: 'sms-messages',
        overrideAccess: true,
        data: {
          toPhone: `+1555${String(stamp + index).slice(-7)}`,
          kind: index % 2 === 0 ? 'reminder' : 'receipt',
          body: `${marker} entry ${String(index + 1).padStart(2, '0')}`,
          status: 'dry_run',
          sentAt: new Date(Date.UTC(2026, 11, 1, 12, index)).toISOString(),
        },
      })
      createdIds.push(created.id)
    }
  })

  afterAll(async () => {
    for (const id of createdIds) {
      await payload.delete({ collection: 'sms-messages', id, overrideAccess: true })
    }
    await payload.db.destroy?.()
  })

  it('returns newest first pages, clamps bounds, and keeps filters on later pages', async () => {
    const first = await getStudioSmsLogPage({
      payloadClient: payload,
      q: marker,
      page: 1,
      limit: 20,
    })
    expect(first.total).toBe(25)
    expect(first.page).toBe(1)
    expect(first.limit).toBe(20)
    expect(first.totalPages).toBe(2)
    expect(first.docs).toHaveLength(20)
    expect(first.from).toBe(1)
    expect(first.to).toBe(20)
    expect(first.hasPrev).toBe(false)
    expect(first.hasNext).toBe(true)
    expect(first.docs[0]?.body).toBe(`${marker} entry 25`)
    expect(first.docs[19]?.body).toBe(`${marker} entry 06`)

    const second = await getStudioSmsLogPage({
      payloadClient: payload,
      q: marker,
      page: '2',
      limit: 20,
    })
    expect(second.page).toBe(2)
    expect(second.docs).toHaveLength(5)
    expect(second.from).toBe(21)
    expect(second.to).toBe(25)
    expect(second.hasPrev).toBe(true)
    expect(second.hasNext).toBe(false)
    expect(second.docs[0]?.body).toBe(`${marker} entry 05`)
    expect(second.docs[4]?.body).toBe(`${marker} entry 01`)
    expect(second.query.q).toBe(marker)

    const overflow = await getStudioSmsLogPage({
      payloadClient: payload,
      q: marker,
      page: '99',
      limit: 20,
    })
    expect(overflow.page).toBe(2)
    expect(overflow.docs).toHaveLength(5)

    const invalid = await getStudioSmsLogPage({
      payloadClient: payload,
      q: marker,
      page: 'nope',
      limit: 20,
    })
    expect(invalid.page).toBe(1)
    expect(invalid.docs).toHaveLength(20)

    const reminders = await getStudioSmsLogPage({
      payloadClient: payload,
      q: marker,
      kind: 'reminder',
      page: 1,
      limit: 20,
    })
    expect(reminders.total).toBe(13)
    expect(reminders.docs.every((row) => row.kind === 'reminder')).toBe(true)
    expect(reminders.query.kind).toBe('reminder')
    expect(reminders.totalPages).toBe(1)
  })
})
