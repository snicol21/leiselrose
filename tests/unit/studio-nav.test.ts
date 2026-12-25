import { describe, expect, it } from 'vitest'
import {
  STUDIO_MOBILE_MORE_LINKS,
  STUDIO_MOBILE_PRIMARY_LINKS,
  STUDIO_NAV_LINKS,
  isStudioMorePath,
  isStudioNavLinkActive,
} from '../../src/lib/studio-nav'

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
    expect(STUDIO_MOBILE_MORE_LINKS.map((link) => link.label)).toEqual(['Activity', 'Admins', 'SMS'])
  })
})

describe('studio nav active routes', () => {
  it('marks Home only on the studio index and nested pages on their section', () => {
    expect(isStudioNavLinkActive('/studio', '/studio')).toBe(true)
    expect(isStudioNavLinkActive('/studio/sets', '/studio')).toBe(false)
    expect(isStudioNavLinkActive('/studio/sets/9', '/studio/sets')).toBe(true)
    expect(isStudioNavLinkActive('/studio/clients/4', '/studio/clients')).toBe(true)
  })

  it('treats Activity, Admins, and SMS as More destinations', () => {
    expect(isStudioMorePath('/studio/activity')).toBe(true)
    expect(isStudioMorePath('/studio/admins')).toBe(true)
    expect(isStudioMorePath('/studio/sms')).toBe(true)
    expect(isStudioMorePath('/studio')).toBe(false)
    expect(isStudioMorePath('/studio/sets')).toBe(false)
    expect(isStudioMorePath('/studio/clients')).toBe(false)
    expect(isStudioMorePath('/studio/appointments')).toBe(false)
  })
})
