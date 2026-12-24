import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'
import { changeStudioRole, createStudioAdmin } from '../../src/lib/admins'
import type { User } from '../../src/payload-types'

const hasDb = Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET)

describe.skipIf(!hasDb)('studio admin management', () => {
  let payload: Payload
  let actor: User

  beforeAll(async () => {
    payload = await getPayload({ config })
    const admins = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 1,
      where: { role: { equals: 'admin' } },
    })
    actor = admins.docs[0] as User
  })

  afterAll(async () => {
    await payload.db.destroy?.()
  })

  it('adds another admin and can promote or demote without a two-admin cap', async () => {
    const stamp = Date.now()
    const extra = await createStudioAdmin(payload, {
      displayName: 'Studio Admin Extra',
      phone: `+1805${String(stamp).slice(-7)}`,
    })
    expect(extra.role).toBe('admin')
    expect(extra.phone).toMatch(/^\+1\d{10}$/)

    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Promotable Client',
        phone: `+1804${String(stamp).slice(-7)}`,
        password: `unused-${stamp}`,
        role: 'client',
      } as never,
    })

    const promoted = await changeStudioRole(payload, actor, client.id, 'admin')
    expect(promoted.role).toBe('admin')

    const demoted = await changeStudioRole(payload, actor, extra.id, 'client')
    expect(demoted.role).toBe('client')
  })

  it('blocks self-demotion and demoting the last remaining admin', async () => {
    await expect(changeStudioRole(payload, actor, actor.id, 'client')).rejects.toThrow(/yourself/)

    const staff = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 100,
      where: { role: { in: ['admin', 'co_admin'] } },
    })
    const others = staff.docs.filter((user) => user.id !== actor.id)
    for (const user of others) {
      await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        context: { seed: true },
        data: { role: 'client' },
      })
    }

    await expect(
      changeStudioRole(payload, { ...actor, id: actor.id + 9999 }, actor.id, 'client'),
    ).rejects.toThrow(/last remaining admin/)

    for (const user of others) {
      await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        context: { seed: true },
        data: { role: user.role },
      })
    }
  })
})
