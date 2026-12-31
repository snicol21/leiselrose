import type { Metadata } from 'next'
import { SITE_NAME } from '@/lib/site'

export const LEGAL_POLICY_PATHS = {
  privacy: '/privacy',
  sms: '/sms-policy',
  terms: '/terms',
} as const

export type LegalPolicyId = keyof typeof LEGAL_POLICY_PATHS

export const LEGAL_POLICY_JUMPS: Array<{ id: LegalPolicyId; href: string; label: string }> = [
  { id: 'privacy', href: LEGAL_POLICY_PATHS.privacy, label: 'Privacy' },
  { id: 'sms', href: LEGAL_POLICY_PATHS.sms, label: 'SMS policy' },
  { id: 'terms', href: LEGAL_POLICY_PATHS.terms, label: 'Terms' },
]

export function legalPolicyMetadata(opts: {
  title: string
  description: string
  path: string
}): Metadata {
  return {
    title: opts.title,
    description: opts.description,
    alternates: {
      canonical: opts.path,
    },
    openGraph: {
      title: `${opts.title} · ${SITE_NAME}`,
      description: opts.description,
      url: opts.path,
      type: 'website',
      siteName: SITE_NAME,
    },
  }
}

export function privacyHashDestination(hash: string | null | undefined): string | null {
  const id = (hash || '').replace(/^#/, '').trim()
  if (id === 'terms') return LEGAL_POLICY_PATHS.terms
  if (id === 'sms') return LEGAL_POLICY_PATHS.sms
  return null
}

function normalizeLegalPathname(pathname: string | null | undefined): string {
  const value = (pathname || '/').split('?')[0] || '/'
  if (value.length > 1 && value.endsWith('/')) return value.slice(0, -1)
  return value
}

export function isLegalPolicyHrefActive(pathname: string | null | undefined, href: string): boolean {
  return normalizeLegalPathname(pathname) === href
}
