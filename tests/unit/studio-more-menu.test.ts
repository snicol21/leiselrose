import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { overlayPathAfterNavigation } from '../../src/lib/menu'

const ROOT = path.resolve(__dirname, '../..')
const STUDIO_NAV = readFileSync(path.join(ROOT, 'src/components/StudioNav.tsx'), 'utf8')
const HEADER = readFileSync(path.join(ROOT, 'src/components/SiteHeaderClient.tsx'), 'utf8')

function openThenNavigate(startPath: string, nextPath: string, returnPath = startPath) {
  let openForPath: string | null = startPath
  openForPath = overlayPathAfterNavigation(openForPath, nextPath)
  const openAfterLeave = openForPath === nextPath
  openForPath = overlayPathAfterNavigation(openForPath, returnPath)
  const openAfterReturn = openForPath === returnPath
  return { openForPath, openAfterLeave, openAfterReturn }
}

describe('Studio More menu route reset', () => {
  it('stays open only while the current path still matches the route that opened it', () => {
    expect(overlayPathAfterNavigation('/studio', '/studio')).toBe('/studio')
    expect(overlayPathAfterNavigation('/studio', '/studio/sets')).toBeNull()
    expect(overlayPathAfterNavigation(null, '/studio')).toBeNull()
  })

  it('closes after leaving /studio for My Nails and stays closed on return', () => {
    const result = openThenNavigate('/studio', '/my-nails')
    expect(result.openAfterLeave).toBe(false)
    expect(result.openAfterReturn).toBe(false)
    expect(result.openForPath).toBeNull()
  })

  it('closes after leaving /studio for Lookbook and stays closed on return', () => {
    const result = openThenNavigate('/studio', '/lookbook')
    expect(result.openAfterLeave).toBe(false)
    expect(result.openAfterReturn).toBe(false)
    expect(result.openForPath).toBeNull()
  })

  it('closes when switching between Studio routes and stays closed if Home is opened again', () => {
    const result = openThenNavigate('/studio', '/studio/sets', '/studio')
    expect(result.openAfterLeave).toBe(false)
    expect(result.openAfterReturn).toBe(false)
    expect(result.openForPath).toBeNull()
  })

  it('wires StudioNav to drop More state on pathname changes and link clicks', () => {
    expect(STUDIO_NAV).toContain('overlayPathAfterNavigation(moreOpenForPath, pathname)')
    expect(STUDIO_NAV).toContain('setMoreOpenForPath(syncedMoreOpenForPath)')
    expect(STUDIO_NAV).toContain('onClick={closeMore}')
    expect(STUDIO_NAV).toContain('onNavigate={closeMore}')
    expect(STUDIO_NAV).toContain('usePresence(')
    expect(STUDIO_NAV).toContain('onStudio ? SURFACE_TRANSITION_MS : 0')
    expect(STUDIO_NAV).not.toContain('\u2014')
  })
})

describe('Site header menu route reset', () => {
  it('closes after leaving a public route and stays closed on return', () => {
    const result = openThenNavigate('/lookbook', '/studio', '/lookbook')
    expect(result.openAfterLeave).toBe(false)
    expect(result.openAfterReturn).toBe(false)
    expect(result.openForPath).toBeNull()
  })

  it('wires the header drawer to drop open state on pathname changes and link clicks', () => {
    expect(HEADER).toContain('overlayPathAfterNavigation(openForPath, pathname)')
    expect(HEADER).toContain('setOpenForPath(syncedOpenForPath)')
    expect(HEADER).toContain('onClick={closeMenu}')
    expect(HEADER).not.toContain('\u2014')
  })
})
