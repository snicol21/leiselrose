import { randomUUID } from 'node:crypto'
import { isStaff } from './access'

export const VISITOR_COOKIE = 'lr_visitor_id'
const VISITOR_MAX_AGE_SECONDS = 365 * 24 * 60 * 60
export const REACTION_IP_BURST_LIMIT = 20
const REACTION_IP_WINDOW_MS = 10 * 60 * 1000

const VISITOR_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const ipHits = new Map<string, number[]>()

export type ReactionActor = {
  userId: number | null
  visitorId: string | null
}

export type ReactionSetRecord = {
  id: number
  featuredInLookbook: boolean
  clientId: number | null
}

export type ReactionRecord = {
  id: number
  setId: number
  userId: number | null
  visitorId: string | null
}

export type ReactionToggleResult = {
  hearted: boolean
  count: number
}

export type ReactionStore = {
  getSet(id: number): Promise<ReactionSetRecord | null>
  findUserReaction(setId: number, userId: number): Promise<ReactionRecord | null>
  findVisitorReaction(setId: number, visitorId: string): Promise<ReactionRecord | null>
  createUserReaction(setId: number, userId: number): Promise<ReactionRecord>
  createVisitorReaction(setId: number, visitorId: string): Promise<ReactionRecord>
  deleteReaction(id: number): Promise<void>
  countReactions(setId: number): Promise<number>
}

export type HeartedSetSortable = {
  heartCount?: number | null
  completedAt?: string | null
}

export function isVisitorId(value: string | null | undefined): value is string {
  return Boolean(value && VISITOR_ID_PATTERN.test(value))
}

export function mintVisitorId(): string {
  return randomUUID()
}

export function visitorCookieOptions() {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    maxAge: VISITOR_MAX_AGE_SECONDS,
  }
}

export function readVisitorIdFromCookieHeader(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim()
    if (!trimmed.startsWith(`${VISITOR_COOKIE}=`)) continue
    const raw = trimmed.slice(VISITOR_COOKIE.length + 1)
    try {
      const value = decodeURIComponent(raw)
      return isVisitorId(value) ? value : null
    } catch {
      return isVisitorId(raw) ? raw : null
    }
  }
  return null
}

export function allowReactionIp(ip: string, now = Date.now()): boolean {
  const key = ip.trim() || 'unknown'
  const windowStart = now - REACTION_IP_WINDOW_MS
  const recent = (ipHits.get(key) || []).filter((stamp) => stamp > windowStart)
  if (recent.length >= REACTION_IP_BURST_LIMIT) {
    ipHits.set(key, recent)
    return false
  }
  recent.push(now)
  ipHits.set(key, recent)
  return true
}

export function resetReactionIpLimits() {
  ipHits.clear()
}

export function canReactToSet(
  set: ReactionSetRecord,
  user: { id?: number | null; role?: unknown } | null | undefined,
): boolean {
  if (set.featuredInLookbook) return true
  if (!user?.id) return false
  if (isStaff(user)) return true
  return set.clientId === user.id
}

export function sortMostLoved<T extends HeartedSetSortable>(sets: T[]): T[] {
  return [...sets].sort((a, b) => {
    const countDiff = (b.heartCount || 0) - (a.heartCount || 0)
    if (countDiff) return countDiff
    return new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime()
  })
}

export function getMostLovedSets<T extends HeartedSetSortable>(sets: T[], limit = 8): T[] {
  const loved = sets.filter((set) => (set.heartCount || 0) >= 1)
  return sortMostLoved(loved).slice(0, Math.max(0, limit))
}

export function formatLovedBy(clientNames: string[], visitorCount: number): string {
  const names = clientNames.map((name) => name.trim()).filter(Boolean)
  const visitors = Math.max(0, visitorCount)
  if (!names.length && !visitors) return 'No hearts yet'
  if (!names.length) {
    return visitors === 1 ? 'Loved by 1 visitor' : `Loved by ${visitors} visitors`
  }

  const visitorLabel = visitors === 1 ? '1 visitor' : `${visitors} visitors`
  if (names.length === 1 && !visitors) return `Loved by ${names[0]}`
  if (names.length === 2 && !visitors) return `Loved by ${names[0]} and ${names[1]}`
  if (!visitors) {
    return `Loved by ${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
  }
  if (names.length === 1) return `Loved by ${names[0]} and ${visitorLabel}`
  return `Loved by ${names.join(', ')}, and ${visitorLabel}`
}

export function publicHeartCountLabel(count: number): string | null {
  return count >= 1 ? String(count) : null
}

export function studioHeartedByLabel(
  clientNames: string[],
  visitorCount: number,
  count: number,
): string | null {
  if (count < 1) return null
  const names = clientNames.map((name) => name.trim()).filter(Boolean)
  const visitors = Math.max(0, visitorCount)
  if (names.length) {
    return formatLovedBy(names, visitors).replace(/^Loved by /, 'Hearted by ')
  }
  if (visitors > 0) {
    return visitors === 1 ? 'Hearted by 1 visitor' : `Hearted by ${visitors} visitors`
  }
  return count === 1 ? 'Hearted by 1 client' : `Hearted by ${count} clients`
}

async function findExistingReaction(
  store: ReactionStore,
  setId: number,
  actor: ReactionActor,
): Promise<ReactionRecord | null> {
  if (actor.userId) return store.findUserReaction(setId, actor.userId)
  if (actor.visitorId) return store.findVisitorReaction(setId, actor.visitorId)
  return null
}

export async function toggleSetReaction(opts: {
  store: ReactionStore
  setId: number
  actor: ReactionActor
  user?: { id?: number | null; role?: unknown } | null
  ip?: string
  rateLimitAnonymous?: boolean
}): Promise<
  | { ok: true; data: ReactionToggleResult }
  | { ok: false; error: string; status: number }
> {
  const set = await opts.store.getSet(opts.setId)
  if (!set) return { ok: false, error: 'Set not found.', status: 404 }
  if (!canReactToSet(set, opts.user ?? (opts.actor.userId ? { id: opts.actor.userId } : null))) {
    return { ok: false, error: 'This set is not available to heart.', status: 403 }
  }

  const anonymous = !opts.actor.userId
  if (anonymous) {
    if (!isVisitorId(opts.actor.visitorId)) {
      return { ok: false, error: 'Could not save this heart.', status: 400 }
    }
    if (opts.rateLimitAnonymous !== false && !allowReactionIp(opts.ip || 'unknown')) {
      return { ok: false, error: 'Please wait a moment before hearting more sets.', status: 429 }
    }
  }

  const existing = await findExistingReaction(opts.store, opts.setId, opts.actor)
  if (existing) {
    await opts.store.deleteReaction(existing.id)
  } else if (opts.actor.userId) {
    try {
      await opts.store.createUserReaction(opts.setId, opts.actor.userId)
    } catch {
      const raced = await opts.store.findUserReaction(opts.setId, opts.actor.userId)
      if (!raced) return { ok: false, error: 'Could not save this heart.', status: 500 }
    }
  } else if (opts.actor.visitorId) {
    try {
      await opts.store.createVisitorReaction(opts.setId, opts.actor.visitorId)
    } catch {
      const raced = await opts.store.findVisitorReaction(opts.setId, opts.actor.visitorId)
      if (!raced) return { ok: false, error: 'Could not save this heart.', status: 500 }
    }
  }

  const hearted = Boolean(await findExistingReaction(opts.store, opts.setId, opts.actor))
  const count = await opts.store.countReactions(opts.setId)
  return { ok: true, data: { hearted, count } }
}
