import { afterEach, describe, expect, it } from 'vitest'
import {
  REACTION_IP_BURST_LIMIT,
  allowReactionIp,
  canReactToSet,
  formatLovedBy,
  isVisitorId,
  publicHeartCountLabel,
  resetReactionIpLimits,
  sortMostLoved,
  toggleSetReaction,
  type ReactionRecord,
  type ReactionSetRecord,
  type ReactionStore,
} from '../../src/lib/set-reactions'

afterEach(() => {
  resetReactionIpLimits()
})

function createMemoryStore(sets: ReactionSetRecord[]): ReactionStore & { reactions: ReactionRecord[] } {
  const reactions: ReactionRecord[] = []
  let nextId = 1

  return {
    reactions,
    async getSet(id) {
      return sets.find((set) => set.id === id) || null
    },
    async findUserReaction(setId, userId) {
      return reactions.find((reaction) => reaction.setId === setId && reaction.userId === userId) || null
    },
    async findVisitorReaction(setId, visitorId) {
      return reactions.find((reaction) => reaction.setId === setId && reaction.visitorId === visitorId) || null
    },
    async createUserReaction(setId, userId) {
      if (reactions.some((reaction) => reaction.setId === setId && reaction.userId === userId)) {
        throw new Error('duplicate user heart')
      }
      const record = { id: nextId++, setId, userId, visitorId: null }
      reactions.push(record)
      return record
    },
    async createVisitorReaction(setId, visitorId) {
      if (reactions.some((reaction) => reaction.setId === setId && reaction.visitorId === visitorId)) {
        throw new Error('duplicate visitor heart')
      }
      const record = { id: nextId++, setId, userId: null, visitorId }
      reactions.push(record)
      return record
    },
    async deleteReaction(id) {
      const index = reactions.findIndex((reaction) => reaction.id === id)
      if (index >= 0) reactions.splice(index, 1)
    },
    async countReactions(setId) {
      return reactions.filter((reaction) => reaction.setId === setId).length
    },
  }
}

const lookbookSet: ReactionSetRecord = { id: 12, featuredInLookbook: true, clientId: 4 }
const privateSet: ReactionSetRecord = { id: 13, featuredInLookbook: false, clientId: 4 }
const visitorA = '11111111-1111-4111-8111-111111111111'
const visitorB = '22222222-2222-4222-8222-222222222222'

describe('set reactions', () => {
  it('toggles a signed-in heart on and off', async () => {
    const store = createMemoryStore([lookbookSet])
    const first = await toggleSetReaction({
      store,
      setId: 12,
      actor: { userId: 7, visitorId: null },
      user: { id: 7, role: 'client' },
    })
    expect(first).toEqual({ ok: true, data: { hearted: true, count: 1 } })

    const second = await toggleSetReaction({
      store,
      setId: 12,
      actor: { userId: 7, visitorId: null },
      user: { id: 7, role: 'client' },
    })
    expect(second).toEqual({ ok: true, data: { hearted: false, count: 0 } })
  })

  it('keeps one heart per signed-in user and one heart per visitor', async () => {
    const store = createMemoryStore([lookbookSet])
    await toggleSetReaction({
      store,
      setId: 12,
      actor: { userId: 7, visitorId: null },
      user: { id: 7, role: 'client' },
    })
    await toggleSetReaction({
      store,
      setId: 12,
      actor: { userId: 7, visitorId: null },
      user: { id: 7, role: 'client' },
    })
    await toggleSetReaction({
      store,
      setId: 12,
      actor: { userId: 7, visitorId: null },
      user: { id: 7, role: 'client' },
    })
    expect(store.reactions.filter((reaction) => reaction.userId === 7)).toHaveLength(1)

    const visitorStore = createMemoryStore([lookbookSet])
    await toggleSetReaction({
      store: visitorStore,
      setId: 12,
      actor: { userId: null, visitorId: visitorA },
      ip: '203.0.113.10',
    })
    await toggleSetReaction({
      store: visitorStore,
      setId: 12,
      actor: { userId: null, visitorId: visitorA },
      ip: '203.0.113.10',
    })
    await toggleSetReaction({
      store: visitorStore,
      setId: 12,
      actor: { userId: null, visitorId: visitorA },
      ip: '203.0.113.10',
    })
    expect(visitorStore.reactions.filter((reaction) => reaction.visitorId === visitorA)).toHaveLength(1)

    const twoVisitors = createMemoryStore([lookbookSet])
    await toggleSetReaction({
      store: twoVisitors,
      setId: 12,
      actor: { userId: null, visitorId: visitorA },
      ip: '203.0.113.11',
    })
    const secondVisitor = await toggleSetReaction({
      store: twoVisitors,
      setId: 12,
      actor: { userId: null, visitorId: visitorB },
      ip: '203.0.113.12',
    })
    expect(secondVisitor).toEqual({ ok: true, data: { hearted: true, count: 2 } })
  })

  it('rate limits anonymous visitors by IP', async () => {
    const store = createMemoryStore([lookbookSet])
    for (let index = 0; index < REACTION_IP_BURST_LIMIT; index += 1) {
      expect(allowReactionIp('198.51.100.20')).toBe(true)
    }
    expect(allowReactionIp('198.51.100.20')).toBe(false)

    resetReactionIpLimits()
    for (let index = 0; index < REACTION_IP_BURST_LIMIT; index += 1) {
      const result = await toggleSetReaction({
        store,
        setId: 12,
        actor: { userId: null, visitorId: visitorA },
        ip: '198.51.100.21',
      })
      expect(result.ok).toBe(true)
    }
    const blocked = await toggleSetReaction({
      store,
      setId: 12,
      actor: { userId: null, visitorId: visitorA },
      ip: '198.51.100.21',
    })
    expect(blocked).toEqual({
      ok: false,
      error: 'Please wait a moment before hearting more sets.',
      status: 429,
    })
  })

  it('sorts most loved sets first and breaks ties by newest', () => {
    const sorted = sortMostLoved([
      { id: 'a', heartCount: 1, completedAt: '2026-12-20T00:00:00.000Z' },
      { id: 'b', heartCount: 4, completedAt: '2026-12-01T00:00:00.000Z' },
      { id: 'c', heartCount: 4, completedAt: '2026-12-18T00:00:00.000Z' },
      { id: 'd', heartCount: 0, completedAt: '2026-12-22T00:00:00.000Z' },
    ])
    expect(sorted.map((set) => set.id)).toEqual(['c', 'b', 'a', 'd'])
  })

  it('only allows hearts on lookbook sets or sets the signed-in user can see', async () => {
    expect(canReactToSet(lookbookSet, null)).toBe(true)
    expect(canReactToSet(privateSet, null)).toBe(false)
    expect(canReactToSet(privateSet, { id: 4, role: 'client' })).toBe(true)
    expect(canReactToSet(privateSet, { id: 9, role: 'client' })).toBe(false)
    expect(canReactToSet(privateSet, { id: 1, role: 'admin' })).toBe(true)

    const store = createMemoryStore([privateSet])
    const blocked = await toggleSetReaction({
      store,
      setId: 13,
      actor: { userId: null, visitorId: visitorA },
      ip: '203.0.113.40',
    })
    expect(blocked).toEqual({
      ok: false,
      error: 'This set is not available to heart.',
      status: 403,
    })
  })

  it('formats studio loved-by copy and hides a public zero count', () => {
    expect(formatLovedBy(['Sarah', 'Kiera'], 4)).toBe('Loved by Sarah, Kiera, and 4 visitors')
    expect(formatLovedBy(['Sarah'], 0)).toBe('Loved by Sarah')
    expect(formatLovedBy([], 1)).toBe('Loved by 1 visitor')
    expect(formatLovedBy([], 0)).toBe('No hearts yet')
    expect(publicHeartCountLabel(0)).toBeNull()
    expect(publicHeartCountLabel(3)).toBe('3')
    expect(isVisitorId(visitorA)).toBe(true)
    expect(isVisitorId('not-a-visitor')).toBe(false)
  })
})
