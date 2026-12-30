import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const NAV_FILES = [
  'src/components/SiteHeaderClient.tsx',
  'src/components/StudioNav.tsx',
  'src/components/SiteFooterClient.tsx',
] as const

describe('nav region links', () => {
  it('renders header, drawer, Studio tabs, More sheet, and footer links through NavLink', () => {
    const navLink = readFileSync(path.join(ROOT, 'src/components/NavLink.tsx'), 'utf8')
    expect(navLink).toContain('handlePrimaryNavClick')
    expect(navLink).toContain('data-nav-link')

    for (const file of NAV_FILES) {
      const source = readFileSync(path.join(ROOT, file), 'utf8')
      expect(source, `${file} must import NavLink`).toContain('NavLink')
      expect(source, `${file} must not import next/link`).not.toContain("from 'next/link'")
      expect(source, `${file} must not render a raw anchor`).not.toMatch(/<a[\s>]/)
      expect(source, `${file} must not render next/link`).not.toMatch(/<Link[\s>]/)
    }

    const header = readFileSync(path.join(ROOT, 'src/components/SiteHeaderClient.tsx'), 'utf8')
    expect(header).toContain('id="site-menu"')
    expect(header).toContain('href="/studio"')
  })
})
