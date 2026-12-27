export function smsStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case 'sent':
      return 'Sent'
    case 'dry_run':
      return 'Logged only in test mode'
    case 'failed':
      return 'Failed'
    case 'skipped_opt_out':
      return 'Not sent: client opted out'
    default:
      return status ? String(status) : 'Unknown'
  }
}

export function smsKindLabel(kind: string | null | undefined): string {
  switch (kind) {
    case 'reminder':
      return 'Reminder'
    case 'receipt':
      return 'Receipt'
    case 'invite':
      return 'Invite'
    case 'login':
      return 'Login code'
    case 'referral':
      return 'Referral'
    default:
      return kind ? String(kind) : 'Text'
  }
}

export function reminderResultMessage(
  status: string | null | undefined,
  clientName: string,
  error?: string | null,
): string {
  switch (status) {
    case 'sent':
      return `Reminder text sent to ${clientName}`
    case 'dry_run':
      return `Logged only in test mode for ${clientName}`
    case 'skipped_opt_out':
      return `Not sent: ${clientName} opted out`
    case 'failed':
      return error === 'Rate limited'
        ? `Reminder failed for ${clientName}. Try again later.`
        : `Reminder failed for ${clientName}`
    default:
      return smsStatusLabel(status)
  }
}
