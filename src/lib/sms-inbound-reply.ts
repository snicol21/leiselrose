import type { Payload } from 'payload'
import { appUrl } from './app-url'
import { normalizePhoneToE164 } from './phone'
import { logTwimlReply } from './sms'
import { inviteLinkReplySmsBody } from './sms-templates'

export const GENERIC_SMS_REPLY = 'Leisel Rose studio received your message.'

export async function buildOkReply(payload: Payload, from: string): Promise<string> {
  const phone = normalizePhoneToE164(from)
  if (!phone) return GENERIC_SMS_REPLY

  const users = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 10,
    where: { phone: { in: [...new Set([phone, from.trim()])] } },
  })
  const client = users.docs.find(
    (user) =>
      normalizePhoneToE164(user.phone) === phone &&
      user.accountEnabled === true &&
      (user.role === 'client' || user.alsoClient === true),
  )
  if (!client) return GENERIC_SMS_REPLY

  const latest = await payload.find({
    collection: 'sms-messages',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    sort: '-sentAt',
    where: {
      and: [
        { client: { equals: client.id } },
        { kind: { in: ['invite', 'receipt'] } },
        { status: { in: ['sent', 'dry_run'] } },
      ],
    },
  })
  const lastKind = latest.docs[0]?.kind
  const pendingInvite =
    Boolean(client.welcomeSentAt) && !client.firstSignedInAt && !client.inviteAcceptedAt
  const wantsInvite = lastKind ? lastKind === 'invite' : pendingInvite

  let body = inviteLinkReplySmsBody(client)
  let kind: 'login' | 'receipt' = 'login'
  if (!wantsInvite) {
    const receipts = await payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      sort: '-completedAt',
      where: {
        and: [
          { client: { equals: client.id } },
          { receiptShareToken: { exists: true } },
        ],
      },
    })
    const receipt = receipts.docs[0]
    if (receipt?.receiptShareToken) {
      body = 'Here is your latest Leisel Rose receipt: ' + appUrl('/receipt/' + encodeURIComponent(receipt.receiptShareToken))
      kind = 'receipt'
    }
  }

  try {
    await logTwimlReply(payload, { client: client.id, toPhone: phone, kind, body })
  } catch (error) {
    console.error('[sms] Could not log inbound OK reply', error)
  }
  return body
}
