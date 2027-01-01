import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import type { Appointment, User } from '@/payload-types'
import {
  automaticReminderSendsAllowed,
  isAutomaticReminderDue,
  isReminderQuietHours,
  REMINDER_LOOKAHEAD_MS,
  REMINDER_MIN_LEAD_MS,
} from './appointment-reminders'
import { sendStudioSms } from './sms'
import { reminderSmsBody } from './sms-templates'

export type AutomaticReminderRunResult = {
  skipped: boolean
  reason: string | null
  scanned: number
  sent: number
  claimed: number
  failed: number
  skippedOptOut: number
}

function emptyResult(
  skipped: boolean,
  reason: string | null,
): AutomaticReminderRunResult {
  return {
    skipped,
    reason,
    scanned: 0,
    sent: 0,
    claimed: 0,
    failed: 0,
    skippedOptOut: 0,
  }
}

function rowsFromExecute(result: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(result)) {
    return result.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
  }
  if (result && typeof result === 'object' && 'rows' in result && Array.isArray(result.rows)) {
    return result.rows.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
  }
  return []
}

async function claimAppointmentReminder(
  payload: Payload,
  appointmentId: number,
  claimedAt: Date,
): Promise<boolean> {
  const stamp = claimedAt.toISOString()
  const result = await payload.db.drizzle.execute(sql`
    UPDATE "appointments"
    SET "reminder_sent_at" = ${stamp}, "updated_at" = ${stamp}
    WHERE "id" = ${appointmentId} AND "reminder_sent_at" IS NULL
    RETURNING "id"
  `)
  return rowsFromExecute(result).length > 0
}

async function releaseAppointmentReminderClaim(
  payload: Payload,
  appointmentId: number,
  claimedAt: Date,
): Promise<void> {
  const stamp = claimedAt.toISOString()
  await payload.db.drizzle.execute(sql`
    UPDATE "appointments"
    SET "reminder_sent_at" = NULL
    WHERE "id" = ${appointmentId} AND "reminder_sent_at" = ${stamp}
  `)
}

function appointmentClient(appointment: Appointment): User | null {
  if (appointment.client && typeof appointment.client === 'object') {
    return appointment.client as User
  }
  return null
}

export async function runAutomaticAppointmentReminders(
  payload: Payload,
  now: Date = new Date(),
): Promise<AutomaticReminderRunResult> {
  if (!automaticReminderSendsAllowed()) {
    return emptyResult(true, 'production_only')
  }
  if (isReminderQuietHours(now)) {
    return emptyResult(true, 'quiet_hours')
  }

  const windowStart = new Date(now.getTime() + REMINDER_MIN_LEAD_MS).toISOString()
  const windowEnd = new Date(now.getTime() + REMINDER_LOOKAHEAD_MS).toISOString()
  const found = await payload.find({
    collection: 'appointments',
    depth: 1,
    overrideAccess: true,
    limit: 200,
    where: {
      and: [
        { status: { equals: 'scheduled' } },
        { reminderSentAt: { exists: false } },
        { scheduledFor: { greater_than: windowStart } },
        { scheduledFor: { less_than_equal: windowEnd } },
      ],
    },
  })

  const result = emptyResult(false, null)
  result.scanned = found.docs.length

  for (const doc of found.docs) {
    const appointment = doc as Appointment
    if (!isAutomaticReminderDue(appointment, now)) continue
    const client = appointmentClient(appointment)
    if (!client?.id) {
      result.failed += 1
      continue
    }
    if (!client.smsOptIn || client.smsOptedOutAt) {
      result.skippedOptOut += 1
      continue
    }

    const claimed = await claimAppointmentReminder(payload, appointment.id, now)
    if (!claimed) continue
    result.claimed += 1

    const sms = await sendStudioSms({
      payload,
      client,
      kind: 'reminder',
      automatic: true,
      body: reminderSmsBody(appointment.scheduledFor, {
        firstName: client.firstName,
        lastName: client.lastName,
        displayName: client.displayName,
      }),
    })

    if (sms.status === 'sent') {
      result.sent += 1
      continue
    }

    await releaseAppointmentReminderClaim(payload, appointment.id, now)
    if (sms.status === 'skipped_opt_out') result.skippedOptOut += 1
    else result.failed += 1
  }

  return result
}
