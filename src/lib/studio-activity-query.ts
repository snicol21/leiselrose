import type { Appointment, NailSet, SmsMessage, User } from '@/payload-types'
import { getPayloadClient } from './payload'
import { buildStudioActivity, type StudioActivityItem } from './studio-activity'

function clientNameOf(value: unknown): string {
  if (value && typeof value === 'object' && 'displayName' in value) {
    return String((value as User).displayName || 'Client')
  }
  return 'Client'
}

export async function getRecentStudioActivity(limit = 16): Promise<StudioActivityItem[]> {
  const payload = await getPayloadClient()
  const [clients, appointments, sets, messages] = await Promise.all([
    payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 200,
      sort: '-updatedAt',
      where: { role: { equals: 'client' } },
    }),
    payload.find({
      collection: 'appointments',
      overrideAccess: true,
      depth: 1,
      limit: 200,
      sort: '-updatedAt',
    }),
    payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      depth: 1,
      limit: 80,
      sort: '-createdAt',
    }),
    payload.find({
      collection: 'sms-messages',
      overrideAccess: true,
      depth: 1,
      limit: 80,
      sort: '-sentAt',
    }),
  ])

  return buildStudioActivity({
    clients: clients.docs.map((doc) => {
      const client = doc as User
      return {
        id: client.id,
        displayName: client.displayName,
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
        clientName: message.client ? clientNameOf(message.client) : null,
        sentAt: message.sentAt,
        status: message.status,
      }
    }),
  }).slice(0, limit)
}
