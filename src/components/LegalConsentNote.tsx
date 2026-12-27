import Link from 'next/link'

export function LegalConsentNote({
  lead,
  extra,
}: {
  lead: string
  extra?: string
}) {
  return (
    <p className="legal-notice">
      {lead}{' '}
      <Link href="/legal#terms">Terms</Link>
      {', '}
      <Link href="/legal#privacy">Privacy</Link>
      {', and '}
      <Link href="/legal#sms">SMS Policy</Link>
      {extra ? `. ${extra}` : '.'}
    </p>
  )
}
