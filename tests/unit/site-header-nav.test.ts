import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const HEADER = readFileSync(path.join(ROOT, 'src/components/SiteHeaderClient.tsx'), 'utf8')
const CSS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const ICONS = readFileSync(path.join(ROOT, 'src/components/ActionIcon.tsx'), 'utf8')

describe('site header Option 2 navigation', () => {
  it('uses the wordmark as home and drops the redundant Home icon button', () => {
    expect(HEADER).toContain('aria-label="Leisel Rose home"')
    expect(HEADER).not.toContain('nav-home')
    expect(HEADER).not.toContain('aria-label="Home"')
    expect(HEADER).not.toContain('ActionIcon name="home"')
    expect(ICONS).not.toContain("'home'")
    expect(CSS).not.toContain('.nav-home')
  })

  it('keeps Lookbook and My Nails top-level for every signed-in role', () => {
    expect(HEADER).toContain('nav-my-nails')
    expect(HEADER).toContain('My Nails')
    expect(HEADER).not.toContain("user.role === 'client' ? '' : ' nav-secondary'")
    expect(HEADER).toContain('className={`nav-link nav-secondary${studioActive ? \' is-active\' : \'\'}`}')
    expect(HEADER).toContain('href="/studio"')
  })

  it('puts Studio and Sign out in the mobile drawer without a duplicate My Nails link', () => {
    const drawerStart = HEADER.indexOf('id="site-menu"')
    expect(drawerStart).toBeGreaterThan(-1)
    const drawer = HEADER.slice(drawerStart)
    expect(drawer).toContain('Studio')
    expect(drawer).toContain('nav-studio-dot')
    expect(drawer).toContain('Sign out')
    expect(drawer).not.toContain('My Nails')
    expect(CSS).toContain('.nav-studio-dot')
  })

  it('uses a compact icon Menu button that stays named Menu for assistive tech', () => {
    expect(HEADER).toContain('aria-label="Menu"')
    expect(HEADER).toContain('aria-expanded={menuOpen}')
    expect(HEADER).toContain('aria-controls="site-menu"')
    expect(HEADER).toContain("ActionIcon name={menuOpen ? 'close' : 'menu'}")
    expect(HEADER).not.toMatch(/>\s*Menu\s*</)
    expect(CSS).toContain('.site-header .nav-menu-btn')
    expect(CSS).toContain('min-width: var(--tap)')
  })

  it('keeps Lookbook and My Nails visible on studio phone routes', () => {
    expect(HEADER).toContain('const showMenu = Boolean(user) && !studioActive')
    expect(CSS).toContain('.site-header.is-studio .nav-my-nails')
    expect(CSS).not.toContain('.site-header.is-studio .nav-home')
  })
})
