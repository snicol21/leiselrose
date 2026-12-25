import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'
import { changeStudioRole, createStudioAdmin, updateStudioAdminAlsoClient } from '../../src/lib/admins'
import { filterStudioClientUsers, isAlsoClient, studioClientsWhere } from '../../src/lib/studio-clients'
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
    expect(isAlsoClient(extra.alsoClient)).toBe(false)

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

  it('updates Include as client and lists those admins with studio clients', async () => {
    const stamp = Date.now()
    const included = await createStudioAdmin(payload, {
      displayName: 'Kiera Also Client',
      phone: `+1806${String(stamp).slice(-7)}`,
      alsoClient: true,
    })
    expect(isAlsoClient(included.alsoClient)).toBe(true)

    const adminOnly = await createStudioAdmin(payload, {
      displayName: 'Admin Only Extra',
      phone: `+1807${String(stamp).slice(-7)}`,
    })
    expect(isAlsoClient(adminOnly.alsoClient)).toBe(false)

    const toggled = await updateStudioAdminAlsoClient(payload, adminOnly.id, true)
    expect(isAlsoClient(toggled.alsoClient)).toBe(true)

    const listed = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 200,
      where: studioClientsWhere(),
    })
    const pickerIds = filterStudioClientUsers(listed.docs as User[]).map((user) => user.id)
    expect(pickerIds).toContain(included.id)
    expect(pickerIds).toContain(adminOnly.id)

    const reverted = await updateStudioAdminAlsoClient(payload, adminOnly.id, false)
    expect(isAlsoClient(reverted.alsoClient)).toBe(false)

    const after = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 200,
      where: studioClientsWhere(),
    })
    const afterIds = filterStudioClientUsers(after.docs as User[]).map((user) => user.id)
    expect(afterIds).toContain(included.id)
    expect(afterIds).not.toContain(adminOnly.id)

    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Regular Client Flag',
        phone: `+1808${String(stamp).slice(-7)}`,
        password: `unused-${stamp}`,
        role: 'client',
      } as never,
    })
    await expect(updateStudioAdminAlsoClient(payload, client.id, true)).rejects.toThrow(/studio admins/)
  })
})
