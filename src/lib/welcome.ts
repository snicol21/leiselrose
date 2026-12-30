import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import { isEmailConfigured, sendWelcomeEmail } from './email'
import {
  hasWelcomeInviteContact,
  normalizePhoneToE164,
  visibleEmail,
  WELCOME_INVITE_CONTACT_HINT,
} from './phone'
import { sendStudioSms } from './sms'
import { persistSmsOptInAfterSuccessfulSend } from './sms-opt-in'
import { welcomeInviteFallbackSmsBody, welcomeInviteSmsBody } from './sms-templates'
import { welcomeInviteMessage } from './invite-status'
import { welcomeLoginUrl } from './otp'
import { STUDIO_VCARD_MEDIA_URL } from './studio-vcard'

export async function enableAndSendWelcomeInvite(opts: {
  payload: Payload
  client: User
}): Promise<{
  accountEnabled: true
  welcomeSentAt: string
  channel: 'sms' | 'email' | 'none'
  deliveryStatus: string
  welcomeMessage: string
  note?: string
}> {
  if (!hasWelcomeInviteContact(opts.client)) {
    throw new Error(WELCOME_INVITE_CONTACT_HINT)
  }

  const welcomeSentAt = new Date().toISOString()
  const welcomeCopy = {
    firstName: opts.client.firstName,
    lastName: opts.client.lastName,
    displayName: opts.client.displayName,
    loginUrl: welcomeLoginUrl(),
  }
  const welcomeMessage = welcomeInviteMessage(welcomeCopy)

  await opts.payload.update({
    collection: 'users',
    id: opts.client.id,
    overrideAccess: true,
    data: {
      accountEnabled: true,
      welcomeSentAt,
    },
  })

  const phone = normalizePhoneToE164(opts.client.phone)
  if (phone) {
    const sms = await sendStudioSms({
      payload: opts.payload,
      client: {
        ...opts.client,
        smsOptIn: opts.client.smsOptedOutAt ? false : true,
      },
      kind: 'invite',
      body: welcomeInviteSmsBody(welcomeCopy),
      fallbackBody: welcomeInviteFallbackSmsBody(welcomeCopy),
      skipStudioRateLimit: true,
      mediaUrl: STUDIO_VCARD_MEDIA_URL,
    })
    await persistSmsOptInAfterSuccessfulSend(opts.payload, opts.client, sms.status)
    return {
      accountEnabled: true,
      welcomeSentAt,
      channel: 'sms',
      deliveryStatus: sms.status,
      welcomeMessage,
      note:
        sms.status === 'skipped_opt_out'
          ? 'This client opted out of SMS. Copy the welcome message instead.'
          : sms.status === 'failed'
            ? sms.error || 'Could not send the welcome text. Copy the message instead.'
            : undefined,
    }
  }

  const email = visibleEmail(opts.client.email)
  if (email) {
    if (!isEmailConfigured()) {
      return {
        accountEnabled: true,
        welcomeSentAt,
        channel: 'email',
        deliveryStatus: 'needs_resend',
        welcomeMessage,
        note: 'Account enabled. Email sending needs RESEND_API_KEY. Copy the welcome message below.',
      }
    }
    const delivered = await sendWelcomeEmail({ to: email, body: welcomeMessage })
    return {
      accountEnabled: true,
      welcomeSentAt,
      channel: 'email',
      deliveryStatus: delivered.ok ? 'sent' : 'failed',
      welcomeMessage,
      note: delivered.ok ? undefined : delivered.error,
    }
  }

  return {
    accountEnabled: true,
    welcomeSentAt,
    channel: 'none',
    deliveryStatus: 'skipped',
    welcomeMessage,
    note: 'Account enabled. Add a phone number or email to send the welcome invite.',
  }
}
