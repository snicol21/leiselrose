import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import { appUrl, createInviteToken, hashInviteToken, inviteExpiryDate } from './invites'
import { sendStudioSms } from './sms'
import { inviteSmsBody } from './sms-templates'

export async function issueClientInvite(opts: {
  payload: Payload
  client: User
  sendSms: boolean
}): Promise<{ inviteUrl: string; smsStatus: string | null }> {
  const token = createInviteToken()
  await opts.payload.update({
    collection: 'users',
    id: opts.client.id,
    overrideAccess: true,
    data: {
      inviteTokenHash: hashInviteToken(token),
      inviteExpiresAt: inviteExpiryDate().toISOString(),
      inviteAcceptedAt: null,
    },
  })

  const inviteUrl = appUrl(`/invite/${token}`)
  let smsStatus: string | null = null
  if (opts.sendSms) {
    const sms = await sendStudioSms({
      payload: opts.payload,
      client: opts.client,
      kind: 'invite',
      body: inviteSmsBody(inviteUrl),
    })
    smsStatus = sms.status
  }

  return { inviteUrl, smsStatus }
}
