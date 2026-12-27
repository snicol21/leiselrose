export const LEGAL_SECTION_IDS = ['privacy', 'sms', 'terms'] as const

export type LegalSectionId = (typeof LEGAL_SECTION_IDS)[number]

export function isLegalSectionId(value: string): value is LegalSectionId {
  return (LEGAL_SECTION_IDS as readonly string[]).includes(value)
}

export function legalSectionIdFromHash(hash: string | null | undefined): LegalSectionId | null {
  const id = (hash || '').replace(/^#/, '').trim()
  return isLegalSectionId(id) ? id : null
}

export function legalSectionIdFromHref(href: string | null | undefined, currentUrl: string): LegalSectionId | null {
  const value = (href || '').trim()
  if (!value) return null
  try {
    const next = new URL(value, currentUrl)
    const current = new URL(currentUrl)
    if (next.origin !== current.origin) return null
    if (next.pathname !== current.pathname || next.search !== current.search) return null
    return legalSectionIdFromHash(next.hash)
  } catch {
    return null
  }
}

export function scrollToLegalSection(id: string): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false
  if (!isLegalSectionId(id)) return false
  const target = document.getElementById(id)
  if (!target) return false
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({
    block: 'start',
    behavior: reduceMotion ? 'auto' : 'smooth',
  })
  return true
}

export function jumpToLegalSection(id: LegalSectionId): boolean {
  if (typeof window === 'undefined') return false
  const scrolled = scrollToLegalSection(id)
  window.history.replaceState(null, '', `#${id}`)
  return scrolled
}
