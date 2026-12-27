import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  isLegalSectionId,
  LEGAL_SECTION_IDS,
  legalSectionIdFromHash,
  legalSectionIdFromHref,
} from '../../src/lib/legal-hash'

const ROOT = path.resolve(__dirname, '../..')
const JUMP_NAV = readFileSync(path.join(ROOT, 'src/components/LegalJumpNav.tsx'), 'utf8')
const HASH_SCROLL = readFileSync(path.join(ROOT, 'src/components/LegalHashScroll.tsx'), 'utf8')
const LEGAL_HASH = readFileSync(path.join(ROOT, 'src/lib/legal-hash.ts'), 'utf8')
const LEGAL_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/legal/page.tsx'), 'utf8')

describe('legal hash jumps', () => {
  it('recognizes privacy, SMS, and terms hashes', () => {
    expect(LEGAL_SECTION_IDS).toEqual(['privacy', 'sms', 'terms'])
    expect(isLegalSectionId('privacy')).toBe(true)
    expect(isLegalSectionId('sms')).toBe(true)
    expect(isLegalSectionId('terms')).toBe(true)
    expect(isLegalSectionId('main')).toBe(false)
    expect(legalSectionIdFromHash('#privacy')).toBe('privacy')
    expect(legalSectionIdFromHash('sms')).toBe('sms')
    expect(legalSectionIdFromHash('#terms')).toBe('terms')
    expect(legalSectionIdFromHash('#main')).toBe(null)
    expect(legalSectionIdFromHash('')).toBe(null)
    expect(legalSectionIdFromHref('#privacy', 'https://leiselrose.com/legal')).toBe('privacy')
    expect(legalSectionIdFromHref('/legal#sms', 'https://leiselrose.com/legal')).toBe('sms')
    expect(legalSectionIdFromHref('/legal#terms', 'https://leiselrose.com/legal#privacy')).toBe('terms')
    expect(legalSectionIdFromHref('/legal#privacy', 'https://leiselrose.com/login')).toBe(null)
  })

  it('jumps in place with replaceState and keeps incoming hash scrolling', () => {
    expect(LEGAL_PAGE).toContain('<LegalJumpNav />')
    expect(LEGAL_PAGE).toContain('<LegalHashScroll />')
    expect(JUMP_NAV).toContain('event.preventDefault()')
    expect(JUMP_NAV).toContain('jumpToLegalSection')
    expect(JUMP_NAV).toContain('href={`#${jump.id}`}')
    expect(LEGAL_HASH).toContain('target.scrollIntoView')
    expect(LEGAL_HASH).toContain("window.history.replaceState(null, '', `#${id}`)")
    expect(HASH_SCROLL).toContain('scrollToLegalSection')
    expect(HASH_SCROLL).toContain('legalSectionIdFromHref')
    expect(HASH_SCROLL).toContain('jumpToLegalSection')
    expect(HASH_SCROLL).toContain("document.addEventListener('click', onClick, true)")
    expect(HASH_SCROLL).toContain("window.addEventListener('hashchange', retryLegalHashScroll)")
  })

  it('keeps legal jump sources free of em dashes', () => {
    for (const source of [JUMP_NAV, HASH_SCROLL, LEGAL_HASH, LEGAL_PAGE]) {
      expect(source.includes('\u2014')).toBe(false)
    }
  })
})
