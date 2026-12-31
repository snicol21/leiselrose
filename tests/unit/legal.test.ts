import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const PRIVACY_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/privacy/page.tsx'), 'utf8')
const SMS_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/sms-policy/page.tsx'), 'utf8')
const TERMS_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/terms/page.tsx'), 'utf8')
const LEGAL_CSS = readFileSync(path.join(ROOT, 'src/app/(frontend)/legal/legal.css'), 'utf8')
const FOOTER = readFileSync(path.join(ROOT, 'src/components/SiteFooterClient.tsx'), 'utf8')
const LOGIN = readFileSync(path.join(ROOT, 'src/app/(frontend)/login/page.tsx'), 'utf8')
const REFER_FORM = readFileSync(path.join(ROOT, 'src/components/ReferralRequestForm.tsx'), 'utf8')
const CONSENT = readFileSync(path.join(ROOT, 'src/components/LegalConsentNote.tsx'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const JUMP_NAV = readFileSync(path.join(ROOT, 'src/components/LegalJumpNav.tsx'), 'utf8')
const LEGAL_POLICY = readFileSync(path.join(ROOT, 'src/lib/legal-policy.ts'), 'utf8')
const HASH_REDIRECT = readFileSync(path.join(ROOT, 'src/components/PrivacyHashRedirect.tsx'), 'utf8')
const POLICY_PAGE = readFileSync(path.join(ROOT, 'src/components/LegalPolicyPage.tsx'), 'utf8')
const SITEMAP = readFileSync(path.join(ROOT, 'src/app/sitemap.ts'), 'utf8')
const NEXT_CONFIG = readFileSync(path.join(ROOT, 'next.config.ts'), 'utf8')
const LEGAL_SOURCES = [
  PRIVACY_PAGE,
  SMS_PAGE,
  TERMS_PAGE,
  LEGAL_CSS,
  FOOTER,
  LOGIN,
  REFER_FORM,
  CONSENT,
  JUMP_NAV,
  HASH_REDIRECT,
  POLICY_PAGE,
] as const
const LEGAL_COPY = `${PRIVACY_PAGE} ${SMS_PAGE} ${TERMS_PAGE}`.replace(/\s+/g, ' ')

describe('legal pages and consent links', () => {
  it('keeps privacy, SMS, and terms on standalone Gloss Noir pages', () => {
    expect(PRIVACY_PAGE).toContain('Privacy policy')
    expect(SMS_PAGE).toContain('SMS policy')
    expect(TERMS_PAGE).toContain('Terms and photo permission')
    expect(POLICY_PAGE).toContain('<LegalJumpNav />')
    expect(LEGAL_POLICY).toContain("label: 'Privacy'")
    expect(LEGAL_POLICY).toContain("label: 'SMS policy'")
    expect(LEGAL_POLICY).toContain("label: 'Terms'")
    expect(LEGAL_POLICY).toContain("privacy: '/privacy'")
    expect(LEGAL_POLICY).toContain("sms: '/sms-policy'")
    expect(LEGAL_POLICY).toContain("terms: '/terms'")
    expect(JUMP_NAV).toContain('LEGAL_POLICY_JUMPS')
    expect(LEGAL_COPY).toContain('first and last name')
    expect(LEGAL_COPY).toContain('optional anonymous browser cookie')
    expect(LEGAL_COPY).toContain('never shown in the public Lookbook')
    expect(LEGAL_COPY).toContain('+1 (855) 774-6139')
    expect(LEGAL_COPY).toContain('Message and data rates may apply')
    expect(LEGAL_COPY).toContain('STOP')
    expect(LEGAL_COPY).toContain('HELP')
    expect(LEGAL_COPY).toContain('your hands and nails only')
    expect(LEGAL_COPY).toContain('never your face, identity, or name')
    expect(LEGAL_COPY).toContain('take it down right away')
    expect(PRIVACY_PAGE).not.toContain('LLC')
    expect(TERMS_PAGE).not.toContain('Inc.')
    expect(POLICY_PAGE).not.toContain('BackBreadcrumbBar')
    expect(LEGAL_CSS).toContain('scroll-margin-top:')
    expect(LEGAL_CSS).toContain(
      'scroll-margin-top: calc(var(--header-row-height) + var(--safe-area-top) + 68px)',
    )
    expect(LEGAL_CSS).toContain('.legal-page .page-title')
    expect(LEGAL_CSS).not.toContain('scroll-margin-top: 128px')
    expect(LEGAL_CSS).not.toContain('scroll-margin-top: 68px')
    expect(LEGAL_CSS).toContain('#ffffff')
    expect(readFileSync(path.join(ROOT, 'src/lib/legal-policy.ts'), 'utf8')).toContain('canonical')
    expect(PRIVACY_PAGE).toContain("path: '/privacy'")
    expect(SMS_PAGE).toContain("path: '/sms-policy'")
    expect(TERMS_PAGE).toContain("path: '/terms'")
  })

  it('adds a compact footer copyright row and consent notes near login and invites', () => {
    expect(FOOTER).toContain('Leisel Rose')
    expect(FOOTER).toContain('getFullYear()')
    expect(FOOTER).toContain('LEGAL_POLICY_JUMPS')
    expect(FOOTER).toContain('isLegalPolicyHrefActive')
    expect(FOOTER).toContain("aria-current={isLegalPolicyHrefActive(pathname, jump.href) ? 'page' : undefined}")
    expect(LOGIN).toContain('By signing in, you agree to our')
    expect(REFER_FORM).toContain('hands-only Lookbook photo permission and SMS notices')
    expect(CONSENT).toContain('href="/terms"')
    expect(CONSENT).toContain('href="/privacy"')
    expect(CONSENT).toContain('href="/sms-policy"')
    expect(GLOBALS).toContain('.site-footer-legal')
    expect(GLOBALS).toContain('.legal-notice')
  })

  it('redirects legacy legal URLs and lists the new pages in the sitemap', () => {
    expect(NEXT_CONFIG).toContain("source: '/legal'")
    expect(NEXT_CONFIG).toContain("destination: '/privacy'")
    expect(NEXT_CONFIG).toContain("source: '/privacy-policy'")
    expect(NEXT_CONFIG).toContain("source: '/sms-terms'")
    expect(NEXT_CONFIG).toContain("source: '/sms'")
    expect(NEXT_CONFIG).toContain("destination: '/sms-policy'")
    expect(PRIVACY_PAGE).toContain('redirectLegacyHashes')
    expect(HASH_REDIRECT).toContain("privacyHashDestination")
    expect(SITEMAP).toContain('LEGAL_POLICY_PATHS.privacy')
    expect(SITEMAP).toContain('LEGAL_POLICY_PATHS.sms')
    expect(SITEMAP).toContain('LEGAL_POLICY_PATHS.terms')
    expect(SITEMAP).not.toContain("'/legal'")
  })

  it('keeps legal copy free of em dashes', () => {
    for (const source of LEGAL_SOURCES) {
      expect(source.includes('\u2014')).toBe(false)
    }
  })
})
