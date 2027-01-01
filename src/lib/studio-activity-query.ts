import type { Payload } from 'payload'
import type { Appointment, NailSet, SmsMessage, User } from '@/payload-types'
import { getFullName } from './names'
import { getPayloadClient } from './payload'
import { buildStudioActivity, type StudioActivityItem } from './studio-activity'
import { relationId } from './studio-sets'
import {
  addSeenActivityId,
  normalizeSeenActivityIds,
  studioActivityMarkAllData,
  paginateStudioActivity,
  parseStudioActivityQuery,
  type StudioActivityPage,
} from './studio-activity-feed'

const ACTIVITY_FETCH_LIMIT = 1000

export type StudioActivitySeenState = {
  lastActivitySeenAt: string | null
  seenActivityIds: string[]
  unreadCount: number
}

function clientNameOf(value: unknown): string {
  if (value && typeof value === 'object' && 'displayName' in value) {
    return getFullName(value as User) || 'Client'
  }
  return 'Client'
}

async function loadStudioActivityItems(payloadClient?: Payload): Promise<StudioActivityItem[]> {
  const payload = payloadClient || (await getPayloadClient())
  const [clients, appointments, sets, messages] = await Promise.all([
    payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: ACTIVITY_FETCH_LIMIT,
      sort: '-updatedAt',
      where: { role: { equals: 'client' } },
    }),
    payload.find({
      collection: 'appointments',
      overrideAccess: true,
      depth: 1,
      limit: ACTIVITY_FETCH_LIMIT,
      sort: '-updatedAt',
    }),
    payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      depth: 1,
      limit: ACTIVITY_FETCH_LIMIT,
      sort: '-createdAt',
    }),
    payload.find({
      collection: 'sms-messages',
      overrideAccess: true,
      depth: 1,
      limit: ACTIVITY_FETCH_LIMIT,
      sort: '-sentAt',
    }),
  ])

  return buildStudioActivity({
    clients: clients.docs.map((doc) => {
      const client = doc as User
      return {
        id: client.id,
        displayName: getFullName(client) || client.displayName,
        createdAt: client.createdAt,
        welcomeSentAt: client.welcomeSentAt,
        inviteAcceptedAt: client.inviteAcceptedAt,
        firstSignedInAt: client.firstSignedInAt,
      }
    }),
    appointments: appointments.docs.map((doc) => {
      const appointment = doc as Appointment
      return {
        id: appointment.id,
        clientName: clientNameOf(appointment.client),
        scheduledFor: appointment.scheduledFor,
        createdAt: appointment.createdAt,
        reminderSentAt: appointment.reminderSentAt,
        status: appointment.status,
        updatedAt: appointment.updatedAt,
      }
    }),
    sets: sets.docs.map((doc) => {
      const set = doc as NailSet
      return {
        id: set.id,
        title: set.title,
        clientName: set.client ? clientNameOf(set.client) : null,
        createdAt: set.createdAt,
        completedAt: set.completedAt,
      }
    }),
    messages: messages.docs.map((doc) => {
      const message = doc as SmsMessage
      return {
        id: message.id,
        kind: message.kind,
        clientId: relationId(message.client),
        clientName: message.client ? clientNameOf(message.client) : null,
        sentAt: message.sentAt,
        status: message.status,
        automatic: Boolean(message.automatic),
      }
    }),
  })
}

async function readStudioActivitySeenState(
  payload: Payload,
  userId: number,
): Promise<{ lastActivitySeenAt: string | null; seenActivityIds: string[] }> {
  const user = (await payload.findByID({
    collection: 'users',
    id: userId,
    overrideAccess: true,
  })) as User
  return {
    lastActivitySeenAt: user.lastActivitySeenAt || null,
    seenActivityIds: normalizeSeenActivityIds(user.seenActivityIds),
  }
}

export async function getStudioActivityPage(input: {
  userId: number
  filter?: unknown
  page?: unknown
  limit?: unknown
  payloadClient?: Payload
  now?: Date
}): Promise<StudioActivityPage> {
  const payload = input.payloadClient || (await getPayloadClient())
  const query = parseStudioActivityQuery(input)
  const [items, seenState] = await Promise.all([
    loadStudioActivityItems(payload),
    readStudioActivitySeenState(payload, input.userId),
  ])
  return paginateStudioActivity(
    items,
    query,
    seenState.lastActivitySeenAt,
    input.now,
    seenState.seenActivityIds,
  )
}

export async function markStudioActivitySeen(
  payload: Payload,
  userId: number,
  now: Date = new Date(),
): Promise<StudioActivitySeenState> {
  const data = studioActivityMarkAllData(now)
  await payload.update({
    collection: 'users',
    id: userId,
    overrideAccess: true,
    data,
  })
  return { ...data, unreadCount: 0 }
}

export async function markStudioActivityItemSeen(
  payload: Payload,
  userId: number,
  itemId: string,
): Promise<StudioActivitySeenState> {
  const current = await readStudioActivitySeenState(payload, userId)
  const seenActivityIds = addSeenActivityId(current.seenActivityIds, itemId)
  await payload.update({
    collection: 'users',
    id: userId,
    overrideAccess: true,
    data: { seenActivityIds },
  })
  const page = await getStudioActivityPage({
    payloadClient: payload,
    userId,
    filter: 'all',
    page: 1,
    limit: 1,
  })
  return {
    lastActivitySeenAt: current.lastActivitySeenAt,
    seenActivityIds,
    unreadCount: page.unreadCount,
  }
}
