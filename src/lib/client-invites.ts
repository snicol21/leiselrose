import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import { welcomeLoginUrl } from './otp'
import { sendStudioSms } from './sms'
import { persistSmsOptInAfterSuccessfulSend } from './sms-opt-in'
import { inviteSmsBody, welcomeInviteFallbackSmsBody } from './sms-templates'
import { STUDIO_VCARD_MEDIA_URL } from './studio-vcard'

export async function sendWelcomeText(opts: {
  payload: Payload
  client: User
  sendSms: boolean
}): Promise<{ inviteUrl: string; smsStatus: string | null }> {
  const inviteUrl = welcomeLoginUrl()
  let smsStatus: string | null = null
  if (opts.sendSms) {
    const sms = await sendStudioSms({
      payload: opts.payload,
      client: {
        ...opts.client,
        smsOptIn: opts.client.smsOptedOutAt ? false : true,
      },
      kind: 'invite',
      body: inviteSmsBody(inviteUrl, {
        firstName: opts.client.firstName,
        lastName: opts.client.lastName,
        displayName: opts.client.displayName,
      }),
      fallbackBody: welcomeInviteFallbackSmsBody({
        firstName: opts.client.firstName,
        lastName: opts.client.lastName,
        displayName: opts.client.displayName,
        loginUrl: inviteUrl,
      }),
      mediaUrl: STUDIO_VCARD_MEDIA_URL,
    })
    smsStatus = sms.status
    await persistSmsOptInAfterSuccessfulSend(opts.payload, opts.client, sms.status)
  }
  return { inviteUrl, smsStatus }
}
