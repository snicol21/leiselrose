import type { Payload } from 'payload'
import type { User } from '@/payload-types'

export const CLIENT_SMS_OPT_IN_BACKFILL_SQL = `UPDATE "users" SET "sms_opt_in" = true WHERE "role" = 'client' AND COALESCE(TRIM("phone"), '') <> '' AND (COALESCE("account_enabled", false) = true OR "welcome_sent_at" IS NOT NULL) AND "sms_opted_out_at" IS NULL AND COALESCE("sms_opt_in", false) = false`

export type SmsOptInUser = {
  id?: number
  role?: string | null
  phone?: string | null
  accountEnabled?: boolean | null
  welcomeSentAt?: string | null
  smsOptIn?: boolean | null
  smsOptedOutAt?: string | null
}

export function smsSendSucceeded(status: string | null | undefined): boolean {
  return status === 'sent' || status === 'dry_run'
}

export function clientEligibleForSmsOptInBackfill(user: SmsOptInUser | null | undefined): boolean {
  if (!user || user.role !== 'client') return false
  if (!String(user.phone || '').trim()) return false
  if (user.smsOptedOutAt) return false
  if (user.smsOptIn) return false
  return Boolean(user.accountEnabled) || Boolean(user.welcomeSentAt)
}

export async function persistClientSmsOptInUnlessStopped(
  payload: Payload,
  client: Pick<User, 'id' | 'smsOptIn' | 'smsOptedOutAt'>,
): Promise<boolean> {
  if (client.smsOptedOutAt) return false
  if (client.smsOptIn) return false
  await payload.update({
    collection: 'users',
    id: client.id,
    overrideAccess: true,
    context: { seed: true },
    data: { smsOptIn: true },
  })
  return true
}

export async function persistSmsOptInAfterSuccessfulSend(
  payload: Payload,
  client: Pick<User, 'id' | 'smsOptIn' | 'smsOptedOutAt'>,
  status: string | null | undefined,
): Promise<boolean> {
  if (!smsSendSucceeded(status)) return false
  return persistClientSmsOptInUnlessStopped(payload, client)
}

export async function backfillClientSmsOptIn(payload: Payload): Promise<{
  scanned: number
  updated: number
  skipped: number
}> {
  let page = 1
  let scanned = 0
  let updated = 0
  let skipped = 0

  while (true) {
    const result = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 100,
      page,
      depth: 0,
    })

    for (const doc of result.docs as User[]) {
      scanned += 1
      if (!clientEligibleForSmsOptInBackfill(doc)) {
        skipped += 1
        continue
      }
      await persistClientSmsOptInUnlessStopped(payload, doc)
      updated += 1
    }

    if (!result.hasNextPage) break
    page += 1
  }

  return { scanned, updated, skipped }
}
