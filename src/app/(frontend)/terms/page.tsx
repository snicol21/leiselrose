import { LegalPolicyPage } from '@/components/LegalPolicyPage'
import { legalPolicyMetadata } from '@/lib/legal-policy'

export const metadata = legalPolicyMetadata({
  title: 'Terms and photo permission',
  description:
    'Invite-only studio terms for Leisel Rose, including hands-only Lookbook photo permission.',
  path: '/terms',
})

export default function TermsPage() {
  return (
    <LegalPolicyPage title="Terms and photo permission">
      <p>
        Leisel Rose is an invite-only personal nail studio site. There is no public sign-up. Visiting
        the site means you are using a private studio space that Leisel shares with invited clients
        and anyone browsing the public Lookbook.
      </p>
      <p>
        <strong>Hands-only photo permission:</strong> Accepting an invite and visiting Leisel Rose
        gives permission for photos or short video clips of <strong>your hands and nails only</strong>{' '}
        (never your face, identity, or name) to be featured in the public Lookbook and site previews.
        Anyone can ask Leisel to remove a set from the public Lookbook at any time and she will take it down right away.
      </p>
      <p>Site photos and brand artwork belong to Leisel Rose.</p>
    </LegalPolicyPage>
  )
}
