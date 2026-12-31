import { LegalPolicyPage } from '@/components/LegalPolicyPage'
import { legalPolicyMetadata } from '@/lib/legal-policy'

export const metadata = legalPolicyMetadata({
  title: 'SMS policy',
  description:
    'How Leisel Rose uses phone numbers for invite texts, sign-in codes, appointment reminders, and set receipts.',
  path: '/sms-policy',
})

export default function SmsPolicyPage() {
  return (
    <LegalPolicyPage title="SMS policy">
      <p>
        Phone numbers are used for invite welcome texts, 6-digit sign-in codes, appointment reminders,
        and set receipts from <span className="legal-phone">+1 (855) 774-6139</span>. Message frequency varies by appointments.
        Message and data rates may apply.
      </p>
      <p>
        Reply <strong>STOP</strong> anytime to opt out, or <strong>HELP</strong> for help.
      </p>
    </LegalPolicyPage>
  )
}
