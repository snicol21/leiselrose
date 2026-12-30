import type { Payload } from 'payload'
import type { NailSet, User } from '@/payload-types'
import { getFirstName } from './names'
import { formatPhoneDisplay } from './phone'
import { receiptSmsBlockReason } from './receipt-sms'
import { sendStudioSms, type SmsStatus } from './sms'
import { receiptSmsBody } from './sms-templates'
import {
  receiptSmsButtonLabel,
  receiptSmsSentMessage,
  type StudioReceiptSmsState,
} from './studio-receipt-sms-copy'
import { relationId } from './studio-sets'
import { loadStudioUserById } from './studio-clients'

export {
  receiptSmsButtonLabel,
  receiptSmsConfirmMessage,
  receiptSmsSentMessage,
  type StudioReceiptSmsState,
} from './studio-receipt-sms-copy'

export const RECEIPT_LINK_MISSING_REASON =
  'This set has no receipt link, so a receipt SMS cannot be sent.'

function receiptSmsFirstName(client: Pick<User, 'firstName' | 'lastName' | 'displayName'> | null): string {
  return getFirstName(client) || 'this client'
}

async function loadSetClient(payload: Payload, set: NailSet): Promise<User | null> {
  if (set.client && typeof set.client === 'object') return set.client as User
  const clientId = relationId(set.client)
  if (clientId == null) return null
  return loadStudioUserById(payload, clientId)
}

async function receiptSmsPreviouslySent(
  payload: Payload,
  shareToken: string | null | undefined,
): Promise<boolean> {
  const token = String(shareToken || '').trim()
  if (!token) return false
  const result = await payload.find({
    collection: 'sms-messages',
    overrideAccess: true,
    limit: 1,
    depth: 0,
    where: {
      and: [
        { kind: { equals: 'receipt' } },
        { status: { in: ['sent', 'dry_run'] } },
        { body: { contains: `/receipt/${token}` } },
      ],
    },
  })
  return result.totalDocs > 0
}

export async function loadStudioReceiptSmsState(
  payload: Payload,
  set: NailSet,
): Promise<StudioReceiptSmsState> {
  const client = await loadSetClient(payload, set)
  const previouslySent = await receiptSmsPreviouslySent(payload, set.receiptShareToken)
  const blockReason = !set.receiptShareToken
    ? RECEIPT_LINK_MISSING_REASON
    : receiptSmsBlockReason(client)
  return {
    blockReason,
    previouslySent,
    firstName: receiptSmsFirstName(client),
    phoneDisplay: formatPhoneDisplay(client?.phone),
    buttonLabel: receiptSmsButtonLabel(previouslySent),
  }
}

export async function sendStudioSetReceiptSms(
  payload: Payload,
  set: NailSet,
): Promise<
  | {
      ok: true
      status: SmsStatus
      message: string
      previouslySent: true
      buttonLabel: 'Resend receipt'
    }
  | {
      ok: false
      error: string
      statusCode: number
    }
> {
  const state = await loadStudioReceiptSmsState(payload, set)
  if (state.blockReason) {
    return { ok: false, error: state.blockReason, statusCode: 400 }
  }
  if (!set.receiptShareToken) {
    return { ok: false, error: RECEIPT_LINK_MISSING_REASON, statusCode: 400 }
  }

  const client = await loadSetClient(payload, set)
  if (!client) {
    return { ok: false, error: receiptSmsBlockReason(null) || 'Choose a client to send a receipt SMS.', statusCode: 400 }
  }

  const sms = await sendStudioSms({
    payload,
    client,
    kind: 'receipt',
    body: receiptSmsBody(set.receiptShareToken, set.title, {
      firstName: client.firstName,
      lastName: client.lastName,
      displayName: client.displayName,
    }),
  })

  if (sms.status === 'sent' || sms.status === 'dry_run') {
    return {
      ok: true,
      status: sms.status,
      message: receiptSmsSentMessage(client.phone || ''),
      previouslySent: true,
      buttonLabel: 'Resend receipt',
    }
  }

  if (sms.status === 'skipped_opt_out') {
    return {
      ok: false,
      error: receiptSmsBlockReason(client) || 'This client has not opted in to SMS.',
      statusCode: 400,
    }
  }

  return {
    ok: false,
    error: sms.error || 'Could not send the receipt SMS.',
    statusCode: 400,
  }
}
