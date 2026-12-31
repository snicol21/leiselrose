import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { isLegalPolicyHrefActive, privacyHashDestination } from '../../src/lib/legal-policy'

const ROOT = path.resolve(__dirname, '../..')
const JUMP_NAV = readFileSync(path.join(ROOT, 'src/components/LegalJumpNav.tsx'), 'utf8')
const HASH_REDIRECT = readFileSync(path.join(ROOT, 'src/components/PrivacyHashRedirect.tsx'), 'utf8')
const PRIVACY_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/privacy/page.tsx'), 'utf8')
const POLICY_PAGE = readFileSync(path.join(ROOT, 'src/components/LegalPolicyPage.tsx'), 'utf8')

describe('legacy legal hash redirects', () => {
  it('forwards leftover /privacy hashes to the matching policy page', () => {
    expect(privacyHashDestination('#terms')).toBe('/terms')
    expect(privacyHashDestination('sms')).toBe('/sms-policy')
    expect(privacyHashDestination('#privacy')).toBe(null)
    expect(privacyHashDestination('#main')).toBe(null)
    expect(privacyHashDestination('')).toBe(null)
  })

  it('keeps jump links on the standalone policy routes', () => {
    expect(POLICY_PAGE).toContain('<LegalJumpNav />')
    expect(PRIVACY_PAGE).toContain('redirectLegacyHashes')
    expect(JUMP_NAV).toContain('href={jump.href}')
    expect(JUMP_NAV).toContain('LEGAL_POLICY_JUMPS')
    expect(JUMP_NAV).toContain("aria-current={active ? 'page' : undefined}")
    expect(HASH_REDIRECT).toContain('window.location.replace')
    expect(HASH_REDIRECT).toContain("window.addEventListener('hashchange', forwardPrivacyHash)")
  })

  it('marks only the matching policy path as active', () => {
    expect(isLegalPolicyHrefActive('/privacy', '/privacy')).toBe(true)
    expect(isLegalPolicyHrefActive('/privacy/', '/privacy')).toBe(true)
    expect(isLegalPolicyHrefActive('/sms-policy', '/sms-policy')).toBe(true)
    expect(isLegalPolicyHrefActive('/terms', '/terms')).toBe(true)
    expect(isLegalPolicyHrefActive('/privacy', '/terms')).toBe(false)
    expect(isLegalPolicyHrefActive('/about', '/privacy')).toBe(false)
  })

  it('keeps legal jump sources free of em dashes', () => {
    for (const source of [JUMP_NAV, HASH_REDIRECT, PRIVACY_PAGE, POLICY_PAGE]) {
      expect(source.includes('\u2014')).toBe(false)
    }
  })
})
