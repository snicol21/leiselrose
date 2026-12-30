import { formatPhoneDisplay } from './phone'

export type StudioReceiptSmsState = {
  blockReason: string | null
  previouslySent: boolean
  firstName: string
  phoneDisplay: string
  buttonLabel: 'Send receipt' | 'Resend receipt'
}

export function receiptSmsButtonLabel(previouslySent: boolean): 'Send receipt' | 'Resend receipt' {
  return previouslySent ? 'Resend receipt' : 'Send receipt'
}

export function receiptSmsConfirmMessage(firstName: string): string {
  return `Text the receipt to ${firstName}?`
}

export function receiptSmsSentMessage(phone: string): string {
  return `Receipt sent to ${formatPhoneDisplay(phone)}`
}
