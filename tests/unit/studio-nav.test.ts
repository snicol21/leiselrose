import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  STUDIO_MOBILE_ACCOUNT_LINKS,
  STUDIO_MOBILE_MORE_LINKS,
  STUDIO_MOBILE_PRIMARY_LINKS,
  STUDIO_NAV_LINKS,
  isStudioMorePath,
  isStudioNavLinkActive,
  isStudioPath,
} from '../../src/lib/studio-nav'

const GLOBALS = readFileSync(path.join(process.cwd(), 'src/app/(frontend)/globals.css'), 'utf8')

describe('studio nav links', () => {
  it('keeps desktop destinations complete and splits mobile into five tabs', () => {
    expect(STUDIO_NAV_LINKS.map((link) => link.label)).toEqual([
      'Home',
      'Activity',
      'Sets',
      'Clients',
      'Admins',
      'Appts',
      'SMS',
    ])
    expect(STUDIO_MOBILE_PRIMARY_LINKS.map((link) => link.label)).toEqual([
      'Home',
      'Sets',
      'Clients',
      'Appts',
    ])
    expect(STUDIO_MOBILE_MORE_LINKS.map((link) => link.label)).toEqual([
      'Activity',
      'Admins',
      'SMS',
      'Earnings',
    ])
    expect(STUDIO_MOBILE_MORE_LINKS.find((link) => link.label === 'Earnings')?.href).toBe('/studio/earnings')
    expect(STUDIO_MOBILE_ACCOUNT_LINKS.map((link) => link.label)).toEqual(['My nails'])
  })

  it('treats studio index and nested studio pages as studio routes', () => {
    expect(isStudioPath('/studio')).toBe(true)
    expect(isStudioPath('/studio/sets')).toBe(true)
    expect(isStudioPath('/studio/clients/4')).toBe(true)
    expect(isStudioPath('/')).toBe(false)
    expect(isStudioPath('/lookbook')).toBe(false)
    expect(isStudioPath('/my-nails')).toBe(false)
    expect(isStudioPath('/login')).toBe(false)
  })
})

describe('studio nav active routes', () => {
  it('marks Home only on the studio index and nested pages on their section', () => {
    expect(isStudioNavLinkActive('/studio', '/studio')).toBe(true)
    expect(isStudioNavLinkActive('/studio/sets', '/studio')).toBe(false)
    expect(isStudioNavLinkActive('/studio/sets/9', '/studio/sets')).toBe(true)
    expect(isStudioNavLinkActive('/studio/clients/4', '/studio/clients')).toBe(true)
  })

  it('treats Activity, Admins, SMS, and Earnings as More destinations', () => {
    expect(isStudioMorePath('/studio/activity')).toBe(true)
    expect(isStudioMorePath('/studio/admins')).toBe(true)
    expect(isStudioMorePath('/studio/sms')).toBe(true)
    expect(isStudioMorePath('/studio/earnings')).toBe(true)
    expect(isStudioMorePath('/studio')).toBe(false)
    expect(isStudioMorePath('/studio/sets')).toBe(false)
    expect(isStudioMorePath('/studio/clients')).toBe(false)
    expect(isStudioMorePath('/studio/appointments')).toBe(false)
  })
})

describe('studio nav viewport pinning', () => {
  it('keeps the studio tab bar fixed on desktop widths', () => {
    expect(GLOBALS).toContain('.studio-nav {\n  position: fixed;')
    expect(GLOBALS).not.toContain('.studio-nav {\n    position: static;')
    expect(GLOBALS).toContain('.site-shell:has(.studio-nav) .site-footer {\n  padding-bottom: calc(148px + var(--safe-area-bottom));\n}')
    expect(GLOBALS).toContain(
      '.studio-nav {\n    position: fixed;\n    left: 0;\n    right: 0;\n    bottom: 0;',
    )
  })

  it('keeps public body from becoming a scroll container that can unpin sticky and fixed chrome', () => {
    expect(GLOBALS).toContain('body {\n  overflow-x: visible;\n  overflow-y: visible;')
    expect(GLOBALS).toContain('html {\n  overflow-x: clip;\n  overflow-y: auto;')
    expect(GLOBALS).not.toContain('body {\n  overflow-x: clip;')
    expect(GLOBALS).toContain('html.studio-app-shell .site-scroll {')
  })

  it('stacks the desktop sticky save bar above the pinned studio tab bar', () => {
    const desktopBrowser = GLOBALS.slice(
      GLOBALS.indexOf('@media (min-width: 769px) and (display-mode: browser)'),
    )
    expect(desktopBrowser).toContain('.site-shell:has(.studio-nav) > .sticky-save {\n    bottom: var(--studio-tabbar-height);')
    expect(desktopBrowser).toContain(
      'padding-bottom: calc(var(--studio-savebar-height) + var(--studio-tabbar-height) + 28px);',
    )
  })
})
