import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { overlayPathAfterNavigation } from '../../src/lib/menu'

const ROOT = path.resolve(__dirname, '../..')
const STUDIO_NAV = readFileSync(path.join(ROOT, 'src/components/StudioNav.tsx'), 'utf8')
const HEADER = readFileSync(path.join(ROOT, 'src/components/SiteHeaderClient.tsx'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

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

  it('closes after leaving /studio for My nails and stays closed on return', () => {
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

  it('opens More without locking document scroll or mutating root styles', () => {
    expect(STUDIO_NAV).not.toContain('useOverlayScrollLock')
    expect(STUDIO_NAV).not.toContain('lockOverlayScroll')
    expect(GLOBALS).toContain(
      '.studio-more-backdrop {\n  position: absolute;\n  inset: 0;\n  min-width: 0;\n  min-height: 0;\n  border: 0;\n  background: rgb(11 10 12 / 0.72);\n  cursor: pointer;\n  touch-action: none;\n  overscroll-behavior: contain;\n}',
    )
    expect(GLOBALS).toContain('max-height: 100%;')
    expect(GLOBALS).toContain(
      '.studio-more-sheet {\n  position: relative;\n  z-index: 1;\n  display: grid;\n  gap: 10px;\n  width: min(100%, 440px);\n  max-height: 100%;\n  margin: 0 auto;\n  padding: 14px 12px 12px;\n  overflow: auto;\n  overscroll-behavior: contain;',
    )
    expect(GLOBALS).not.toContain('\u2014')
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
