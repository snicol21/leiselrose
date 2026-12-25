export type StudioClientOption = {
  id: number
  displayName: string
  phone?: string | null
  smsOptIn?: boolean | null
  smsOptedOutAt?: string | null
  isAdmin?: boolean | null
}

export function receiptSmsBlockReason(
  client:
    | {
        phone?: string | null
        smsOptIn?: boolean | null
        smsOptedOutAt?: string | null
      }
    | null
    | undefined,
): string | null {
  if (!client) return 'Choose a client to send a receipt SMS.'
  if (!client.phone) return 'This client has no phone number, so a receipt SMS cannot be sent.'
  if (client.smsOptedOutAt) return 'This client has opted out of SMS.'
  if (!client.smsOptIn) return 'This client has not opted in to SMS.'
  return null
}
