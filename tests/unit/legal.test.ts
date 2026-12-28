import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const LEGAL_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/legal/page.tsx'), 'utf8')
const LEGAL_CSS = readFileSync(path.join(ROOT, 'src/app/(frontend)/legal/legal.css'), 'utf8')
const FOOTER = readFileSync(path.join(ROOT, 'src/components/SiteFooterClient.tsx'), 'utf8')
const LOGIN = readFileSync(path.join(ROOT, 'src/app/(frontend)/login/page.tsx'), 'utf8')
const REFER_FORM = readFileSync(path.join(ROOT, 'src/components/ReferralRequestForm.tsx'), 'utf8')
const CONSENT = readFileSync(path.join(ROOT, 'src/components/LegalConsentNote.tsx'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

const JUMP_NAV = readFileSync(path.join(ROOT, 'src/components/LegalJumpNav.tsx'), 'utf8')
const HASH_SCROLL = readFileSync(path.join(ROOT, 'src/components/LegalHashScroll.tsx'), 'utf8')
const LEGAL_SOURCES = [LEGAL_PAGE, LEGAL_CSS, FOOTER, LOGIN, REFER_FORM, CONSENT, JUMP_NAV, HASH_SCROLL] as const
const LEGAL_COPY = LEGAL_PAGE.replace(/\s+/g, ' ')

describe('legal page and consent links', () => {
  it('keeps privacy, SMS, and terms on one Gloss Noir legal page', () => {
    expect(LEGAL_PAGE).toContain('id="privacy"')
    expect(LEGAL_PAGE).toContain('id="sms"')
    expect(LEGAL_PAGE).toContain('id="terms"')
    expect(LEGAL_PAGE).toContain('Privacy policy')
    expect(LEGAL_PAGE).toContain('SMS policy')
    expect(LEGAL_PAGE).toContain('Terms and photo permission')
    expect(LEGAL_PAGE).toContain('<LegalJumpNav />')
    expect(JUMP_NAV).toContain('Privacy')
    expect(JUMP_NAV).toContain('SMS policy')
    expect(JUMP_NAV).toContain('Terms')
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
    expect(LEGAL_PAGE).not.toContain('LLC')
    expect(LEGAL_PAGE).not.toContain('Inc.')
    expect(LEGAL_PAGE).not.toContain('BackBreadcrumbBar')
    expect(LEGAL_CSS).toContain('scroll-margin-top:')
    expect(LEGAL_CSS).toContain(
      'scroll-margin-top: calc(var(--header-row-height) + var(--safe-area-top) + 68px)',
    )
    expect(LEGAL_CSS).not.toContain('scroll-margin-top: 128px')
    expect(LEGAL_CSS).not.toContain('scroll-margin-top: 68px')
    expect(LEGAL_CSS).toContain('#ffffff')
  })

  it('adds a compact footer copyright row and consent notes near login and invites', () => {
    expect(FOOTER).toContain('Leisel Rose')
    expect(FOOTER).toContain('getFullYear()')
    expect(FOOTER).toContain('href="/legal#privacy"')
    expect(FOOTER).toContain('href="/legal#sms"')
    expect(FOOTER).toContain('href="/legal#terms"')
    expect(LOGIN).toContain('By signing in, you agree to our')
    expect(REFER_FORM).toContain('hands-only Lookbook photo permission and SMS notices')
    expect(CONSENT).toContain('href="/legal#terms"')
    expect(CONSENT).toContain('href="/legal#privacy"')
    expect(CONSENT).toContain('href="/legal#sms"')
    expect(GLOBALS).toContain('.site-footer-legal')
    expect(GLOBALS).toContain('.legal-notice')
  })

  it('keeps legal copy free of em dashes', () => {
    for (const source of LEGAL_SOURCES) {
      expect(source.includes('\u2014')).toBe(false)
    }
  })
})
