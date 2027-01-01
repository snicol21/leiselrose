import { describe, expect, it } from 'vitest'
import {
  canLinkStudioClient,
  canViewStudioClientHistory,
  filterStudioClientUsers,
  isAlsoClient,
  isStudioClientUser,
  parseAdminAlsoClientUpdate,
  parseAlsoClientFlag,
  studioClientPickerLabel,
} from '../../src/lib/studio-client-flags'
import { studioClientsWhere, studioClientsWhereIncluding } from '../../src/lib/studio-clients'

describe('alsoClient studio client helpers', () => {
  it('treats null and undefined alsoClient as false', () => {
    expect(isAlsoClient(true)).toBe(true)
    expect(isAlsoClient(false)).toBe(false)
    expect(isAlsoClient(null)).toBe(false)
    expect(isAlsoClient(undefined)).toBe(false)
  })

  it('includes regular clients and admins with alsoClient true', () => {
    expect(isStudioClientUser({ id: 1, role: 'client', alsoClient: false })).toBe(true)
    expect(isStudioClientUser({ id: 2, role: 'admin', alsoClient: true })).toBe(true)
    expect(isStudioClientUser({ id: 3, role: 'co_admin', alsoClient: true })).toBe(true)
    expect(isStudioClientUser({ id: 4, role: 'admin', alsoClient: false })).toBe(false)
    expect(isStudioClientUser({ id: 5, role: 'co_admin', alsoClient: null })).toBe(false)
    expect(isStudioClientUser({ id: 6, role: 'admin' })).toBe(false)
  })

  it('filters picker users and keeps already linked admins', () => {
    const users = [
      { id: 1, role: 'client' as const, alsoClient: false },
      { id: 2, role: 'admin' as const, alsoClient: true },
      { id: 3, role: 'admin' as const, alsoClient: false },
      { id: 4, role: 'co_admin' as const, alsoClient: null },
    ]
    expect(filterStudioClientUsers(users).map((user) => user.id)).toEqual([1, 2])
    expect(filterStudioClientUsers(users, [3]).map((user) => user.id)).toEqual([1, 2, 3])
  })

  it('allows linking an admin only when alsoClient is true or already linked', () => {
    const admin = { id: 9, role: 'admin' as const, alsoClient: false }
    expect(canLinkStudioClient(admin)).toBe(false)
    expect(canLinkStudioClient({ ...admin, alsoClient: true })).toBe(true)
    expect(canLinkStudioClient(admin, { alreadyLinkedId: 9 })).toBe(true)
    expect(canLinkStudioClient(admin, { alreadyLinkedId: 8 })).toBe(false)
    expect(canLinkStudioClient({ id: 1, role: 'client' })).toBe(true)
  })

  it('opens client history for alsoClient admins or admins with linked records', () => {
    expect(canViewStudioClientHistory({ id: 1, role: 'client' })).toBe(true)
    expect(canViewStudioClientHistory({ id: 2, role: 'admin', alsoClient: true })).toBe(true)
    expect(canViewStudioClientHistory({ id: 3, role: 'admin', alsoClient: false })).toBe(false)
    expect(canViewStudioClientHistory({ id: 3, role: 'admin', alsoClient: false }, true)).toBe(true)
  })

  it('builds Payload where clauses for client pickers', () => {
    expect(studioClientsWhere()).toEqual({
      or: [
        { role: { equals: 'client' } },
        {
          and: [{ role: { in: ['admin', 'co_admin'] } }, { alsoClient: { equals: true } }],
        },
      ],
    })
    expect(studioClientsWhereIncluding([12, null, 12])).toEqual({
      or: [studioClientsWhere(), { id: { in: [12] } }],
    })
  })

  it('labels admin picker options and parses alsoClient updates', () => {
    expect(studioClientPickerLabel({ displayName: 'Kiera' })).toBe('Kiera')
    expect(studioClientPickerLabel({ displayName: 'Kiera', isAdmin: true })).toBe('Kiera (Admin)')
    expect(parseAlsoClientFlag(true)).toBe(true)
    expect(parseAlsoClientFlag(false)).toBe(false)
    expect(parseAlsoClientFlag(undefined)).toBeUndefined()
    expect(parseAdminAlsoClientUpdate({ userId: 4, alsoClient: true })).toEqual({
      userId: 4,
      alsoClient: true,
    })
    expect(parseAdminAlsoClientUpdate({ userId: 4, alsoClient: 'yes' }).error).toMatch(/true or false/)
    expect(parseAdminAlsoClientUpdate({ alsoClient: true }).error).toMatch(/User is required/)
    expect(parseAdminAlsoClientUpdate({ userId: 4 }).error).toMatch(/Include as client is required/)
  })
})
