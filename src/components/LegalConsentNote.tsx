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
      <Link href="/terms">Terms</Link>
      {', '}
      <Link href="/privacy">Privacy</Link>
      {', and '}
      <Link href="/sms-policy">SMS policy</Link>
      {extra ? `. ${extra}` : '.'}
    </p>
  )
}
