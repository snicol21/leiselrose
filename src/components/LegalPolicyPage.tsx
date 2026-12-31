import type { ReactNode } from 'react'
import { LegalJumpNav } from '@/components/LegalJumpNav'
import { PageHeading } from '@/components/SectionHeading'
import { PrivacyHashRedirect } from '@/components/PrivacyHashRedirect'
import '@/app/(frontend)/legal/legal.css'

export function LegalPolicyPage({
  title,
  children,
  redirectLegacyHashes = false,
}: {
  title: string
  children: ReactNode
  redirectLegacyHashes?: boolean
}) {
  return (
    <article className="legal-page">
      {redirectLegacyHashes ? <PrivacyHashRedirect /> : null}
      <PageHeading kicker="Leisel Rose" title={title} />
      <LegalJumpNav />
      <section className="legal-section">{children}</section>
    </article>
  )
}
