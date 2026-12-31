import { LegalPolicyPage } from '@/components/LegalPolicyPage'
import { legalPolicyMetadata } from '@/lib/legal-policy'

export const metadata = legalPolicyMetadata({
  title: 'Privacy policy',
  description:
    'How Leisel Rose stores and uses client details for the invite-only nail studio, including optional Lookbook heart cookies.',
  path: '/privacy',
})

export default function PrivacyPage() {
  return (
    <LegalPolicyPage title="Privacy policy" redirectLegacyHashes>
      <p>
        Leisel Rose stores the details needed to run the studio: your first and last name, phone
        number, optional email, appointment history, and photos and records of your nail sets. If you
        heart a Lookbook set, the site may keep an optional anonymous browser cookie so that heart can
        stay with your visit.
      </p>
      <p>
        This information is only used to run Leisel Rose. It is never sold, and it is never shared
        with third-party marketers. Client names stay private and are never shown in the public Lookbook.
      </p>
    </LegalPolicyPage>
  )
}
