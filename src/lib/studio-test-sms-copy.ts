export const STUDIO_TEST_SMS_TEMPLATES = ['invite', 'receipt', 'signin', 'reminder'] as const
export type StudioTestSmsTemplate = (typeof STUDIO_TEST_SMS_TEMPLATES)[number]

export const STUDIO_TEST_SMS_TEMPLATE_LABELS: Record<StudioTestSmsTemplate, string> = {
  invite: 'Welcome invite',
  receipt: 'Receipt',
  signin: 'Sign-in link',
  reminder: 'Appointment reminder',
}

export const STUDIO_TEST_SMS_SEND_LABELS: Record<StudioTestSmsTemplate, string> = {
  invite: 'Send welcome invite',
  receipt: 'Send receipt',
  signin: 'Send sign-in link',
  reminder: 'Send appointment reminder',
}

export function parseStudioTestSmsTemplate(value: unknown): StudioTestSmsTemplate | null {
  return STUDIO_TEST_SMS_TEMPLATES.includes(value as StudioTestSmsTemplate)
    ? (value as StudioTestSmsTemplate)
    : null
}
