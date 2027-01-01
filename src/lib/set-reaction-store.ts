import { cookies } from 'next/headers'
import type { Payload } from 'payload'
import type { NailSet, User } from '@/payload-types'
import { getCurrentUser } from './auth'
import { getFirstName } from './names'
import { getPayloadClient } from './payload'
import { omitMissingSetRenditions } from './omit-missing-renditions'
import { toPublicLookbookSet, type PublicLookbookSet } from './privacy'
import {
  VISITOR_COOKIE,
  canReactToSet,
  isVisitorId,
  type ReactionActor,
  type ReactionRecord,
  type ReactionSetRecord,
  type ReactionStore,
} from './set-reactions'
import { relationId } from './studio-sets'

type ReactionDoc = {
  id: number
  set?: unknown
  user?: unknown
  visitorId?: string | null
}

export type SetHeartSummary = {
  count: number
  clientNames: string[]
  visitorCount: number
}

function toReactionRecord(doc: ReactionDoc): ReactionRecord {
  return {
    id: doc.id,
    setId: relationId(doc.set) || 0,
    userId: relationId(doc.user),
    visitorId: doc.visitorId || null,
  }
}

function toReactionSet(doc: NailSet): ReactionSetRecord {
  return {
    id: doc.id,
    featuredInLookbook: Boolean(doc.featuredInLookbook),
    clientId: relationId(doc.client),
  }
}

export function createPayloadReactionStore(payload: Payload): ReactionStore {
  return {
    async getSet(id) {
      try {
        const doc = (await payload.findByID({
          collection: 'nail-sets',
          id,
          overrideAccess: true,
          depth: 0,
        })) as NailSet
        return doc ? toReactionSet(doc) : null
      } catch {
        return null
      }
    },
    async findUserReaction(setId, userId) {
      const result = await payload.find({
        collection: 'nail-set-reactions',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: {
          and: [{ set: { equals: setId } }, { user: { equals: userId } }],
        },
      })
      const doc = result.docs[0] as ReactionDoc | undefined
      return doc ? toReactionRecord(doc) : null
    },
    async findVisitorReaction(setId, visitorId) {
      const result = await payload.find({
        collection: 'nail-set-reactions',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: {
          and: [{ set: { equals: setId } }, { visitorId: { equals: visitorId } }],
        },
      })
      const doc = result.docs[0] as ReactionDoc | undefined
      return doc ? toReactionRecord(doc) : null
    },
    async createUserReaction(setId, userId) {
      const doc = (await payload.create({
        collection: 'nail-set-reactions',
        overrideAccess: true,
        data: { set: setId, user: userId },
      })) as ReactionDoc
      return toReactionRecord(doc)
    },
    async createVisitorReaction(setId, visitorId) {
      const doc = (await payload.create({
        collection: 'nail-set-reactions',
        overrideAccess: true,
        data: { set: setId, visitorId },
      })) as ReactionDoc
      return toReactionRecord(doc)
    },
    async deleteReaction(id) {
      await payload.delete({
        collection: 'nail-set-reactions',
        id,
        overrideAccess: true,
      })
    },
    async countReactions(setId) {
      const result = await payload.count({
        collection: 'nail-set-reactions',
        overrideAccess: true,
        where: { set: { equals: setId } },
      })
      return result.totalDocs
    },
  }
}

async function currentReactionActor(): Promise<ReactionActor & { user: User | null }> {
  try {
    const user = await getCurrentUser()
    if (user?.id) {
      return { user, userId: user.id, visitorId: null }
    }
    const cookieStore = await cookies()
    const visitorId = cookieStore.get(VISITOR_COOKIE)?.value
    return {
      user: null,
      userId: null,
      visitorId: isVisitorId(visitorId) ? visitorId : null,
    }
  } catch {
    return { user: null, userId: null, visitorId: null }
  }
}

async function loadReactionsForSets(payload: Payload, setIds: number[]): Promise<ReactionDoc[]> {
  if (!setIds.length) return []
  const result = await payload.find({
    collection: 'nail-set-reactions',
    overrideAccess: true,
    depth: 0,
    limit: 10000,
    where: { set: { in: setIds } },
  })
  return result.docs as ReactionDoc[]
}

export async function attachLookbookReactions<T extends { id: string | number }>(
  sets: T[],
  actor?: ReactionActor,
): Promise<Array<T & { heartCount: number; hearted: boolean }>> {
  if (!sets.length) return []
  const payload = await getPayloadClient()
  const resolvedActor = actor ?? (await currentReactionActor())
  const ids = sets.map((set) => Number(set.id)).filter((id) => Number.isFinite(id))
  const reactions = await loadReactionsForSets(payload, ids)
  const counts = new Map<number, number>()
  const hearted = new Set<number>()

  for (const reaction of reactions) {
    const setId = relationId(reaction.set)
    if (setId == null) continue
    counts.set(setId, (counts.get(setId) || 0) + 1)
    if (resolvedActor.userId && relationId(reaction.user) === resolvedActor.userId) {
      hearted.add(setId)
    } else if (
      !resolvedActor.userId &&
      resolvedActor.visitorId &&
      reaction.visitorId === resolvedActor.visitorId
    ) {
      hearted.add(setId)
    }
  }

  return sets.map((set) => {
    const setId = Number(set.id)
    return {
      ...set,
      heartCount: counts.get(setId) || 0,
      hearted: hearted.has(setId),
    }
  })
}

export async function attachStudioHeartCounts<T extends { id: number }>(
  sets: T[],
): Promise<Array<T & { heartCount: number }>> {
  if (!sets.length) return []
  const payload = await getPayloadClient()
  const reactions = await loadReactionsForSets(
    payload,
    sets.map((set) => set.id),
  )
  const counts = new Map<number, number>()
  for (const reaction of reactions) {
    const setId = relationId(reaction.set)
    if (setId == null) continue
    counts.set(setId, (counts.get(setId) || 0) + 1)
  }
  return sets.map((set) => ({ ...set, heartCount: counts.get(set.id) || 0 }))
}

export async function getSetHeartSummary(setId: number): Promise<SetHeartSummary> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'nail-set-reactions',
    overrideAccess: true,
    depth: 1,
    limit: 1000,
    sort: 'createdAt',
    where: { set: { equals: setId } },
  })

  const clientNames: string[] = []
  let visitorCount = 0
  for (const doc of result.docs as ReactionDoc[]) {
    if (doc.user && typeof doc.user === 'object') {
      const name = getFirstName(doc.user as User)
      if (name) clientNames.push(name)
      else clientNames.push('Client')
    } else if (relationId(doc.user)) {
      clientNames.push('Client')
    } else if (doc.visitorId) {
      visitorCount += 1
    }
  }

  return {
    count: result.totalDocs,
    clientNames,
    visitorCount,
  }
}

export async function getFavoritedSetsForUser(user: User): Promise<PublicLookbookSet[]> {
  const payload = await getPayloadClient()
  const reactions = await payload.find({
    collection: 'nail-set-reactions',
    overrideAccess: true,
    depth: 0,
    limit: 200,
    sort: '-createdAt',
    where: { user: { equals: user.id } },
  })
  const setIds = reactions.docs
    .map((doc) => relationId((doc as ReactionDoc).set))
    .filter((id): id is number => id != null)
  if (!setIds.length) return []

  const sets = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    depth: 1,
    limit: setIds.length,
    where: { id: { in: setIds } },
  })

  const byId = new Map(sets.docs.map((doc) => [doc.id, doc as NailSet]))
  const visible: PublicLookbookSet[] = []
  for (const id of setIds) {
    const doc = byId.get(id)
    if (!doc) continue
    const record = toReactionSet(doc)
    if (!doc.featuredInLookbook) continue
    if (!canReactToSet(record, user)) continue
    const publicSet = await omitMissingSetRenditions(toPublicLookbookSet(doc))
    if (!publicSet.photos.length) continue
    visible.push({ ...publicSet, heartCount: 0, hearted: true })
  }

  return attachLookbookReactions(visible, { userId: user.id, visitorId: null })
}
