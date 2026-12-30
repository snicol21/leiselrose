import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const CSS = readFileSync(path.join(ROOT, 'src/components/section-head.css'), 'utf8')
const STUDIO_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/(index)/page.tsx'), 'utf8')
const HOME_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/(home)/page.tsx'), 'utf8')
const SKELETONS = readFileSync(path.join(ROOT, 'src/components/RouteSkeletons.tsx'), 'utf8')
const SECTION_HEADING = readFileSync(path.join(ROOT, 'src/components/SectionHeading.tsx'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

const SECTION_HEAD_FILES = [
  ['studio page', STUDIO_PAGE],
  ['section heading', SECTION_HEADING],
  ['route skeletons', SKELETONS],
] as const

function sectionHeadBlocks(source: string) {
  return [...source.matchAll(/<div className="section-head">[\s\S]*?<\/div>/g)].map((match) => match[0])
}

describe('section-head CSS', () => {
  it('spans the full container and baseline-aligns the heading with the action', () => {
    expect(CSS).toContain('.section-head,')
    expect(CSS).toContain('.section .section-head {')
    expect(CSS).toContain('width: 100%;')
    expect(CSS).toContain('display: flex;')
    expect(CSS).toContain('align-items: baseline;')
    expect(CSS).toContain('justify-content: space-between;')
    expect(CSS).toContain('gap: 12px;')
    expect(CSS).toContain('padding-inline-end: 0;')
  })

  it('styles section-head-link as a peachy accent text action with a 44px tap target', () => {
    expect(CSS).toContain('--accent: #F4B2A1;')
    expect(CSS).toContain('.section-head-link {')
    expect(CSS).toContain('color: var(--accent);')
    expect(CSS).toContain('font-weight: 600;')
    expect(CSS).toContain('min-height: 44px;')
    expect(CSS).toContain('display: inline-flex;')
    expect(CSS).toContain('align-items: center;')
    expect(CSS).toContain('gap: 4px;')
    expect(CSS).toContain('padding: 0 2px;')
    expect(CSS).toContain('border: 0;')
    expect(CSS).toContain('background: transparent;')
    expect(CSS).toContain('.section-head-link:hover,')
    expect(CSS).toContain('.section-head-link:active {')
    expect(CSS).toContain('filter: brightness(1.12);')
    expect(CSS).toContain('text-decoration: underline;')
  })

  it('keeps the dedicated stylesheet free of em dashes', () => {
    expect(CSS.includes('\u2014')).toBe(false)
  })
})

describe('section-head markup', () => {
  it('imports the dedicated stylesheet from every section-head surface', () => {
    expect(STUDIO_PAGE).toContain("import '@/components/section-head.css'")
    expect(HOME_PAGE).toContain('<SectionHeading')
    expect(SECTION_HEADING).toContain("import './section-head.css'")
    expect(SKELETONS).toContain("import '@/components/section-head.css'")
  })

  it('uses section-head-link with a hidden chevron instead of the nav-link pill', () => {
    expect(STUDIO_PAGE).toContain('Recent sets')
    expect(STUDIO_PAGE).toContain('className="section-head-link"')
    expect(STUDIO_PAGE).toContain('href="/studio/sets"')
    expect(STUDIO_PAGE).toContain('See all <span aria-hidden="true">›</span>')

    expect(HOME_PAGE).toContain('href={spotlight.seeAllHref}')
    expect(HOME_PAGE).toContain('href={leiselsPicksSeeAllHref(picks)}')
    expect(HOME_PAGE).toContain('href="/lookbook"')
    expect(HOME_PAGE.match(/className="section-head-link"/g)?.length).toBe(3)
    expect(HOME_PAGE.match(/See all <span aria-hidden="true">›<\/span>/g)?.length).toBe(3)

    for (const [name, source] of SECTION_HEAD_FILES) {
      const blocks = sectionHeadBlocks(source)
      expect(blocks.length, `${name} should keep section-head rows`).toBeGreaterThan(0)
      for (const block of blocks) {
        expect(block, `${name} section-head should not reuse nav-link`).not.toContain('nav-link')
      }
      expect(source.includes('\u2014'), `${name} should not contain em dashes`).toBe(false)
    }
  })

  it('leaves header nav-link pills in place for site chrome', () => {
    expect(GLOBALS).toContain('.nav-link, .btn, .chip, .icon-btn {')
    expect(GLOBALS).toContain('border-radius: 999px;')
  })
})
