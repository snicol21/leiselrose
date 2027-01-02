import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const GLOBALS = readFileSync(path.join(process.cwd(), 'src/app/(frontend)/globals.css'), 'utf8')

function mediaBlock(css: string, query: string) {
  const start = css.indexOf(query)
  expect(start).toBeGreaterThan(-1)
  const open = css.indexOf('{', start)
  let depth = 0
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1
    if (css[index] === '}') {
      depth -= 1
      if (depth === 0) return css.slice(open + 1, index)
    }
  }
  return ''
}

describe('studio nav pin CSS', () => {
  it('keeps the default studio tab bar position fixed and the Studio shell in flow', () => {
    expect(GLOBALS).toContain('.studio-nav {\n  position: fixed;')
    expect(GLOBALS).not.toContain('.studio-nav {\n    position: static;')
    expect(GLOBALS).not.toMatch(/\.studio-nav\s*\{[^}]*position:\s*static/)

    const desktop = mediaBlock(GLOBALS, '@media (min-width: 760px)')
    expect(desktop).toContain('.studio-nav {\n    position: fixed;')
    expect(desktop).toContain('bottom: 0;')

    const phone = mediaBlock(GLOBALS, '@media (max-width: 768px), (display-mode: standalone)')
    expect(phone).toContain('.studio-nav {\n    position: fixed;')
    expect(phone).toContain('bottom: 0;')
    expect(GLOBALS).toContain('html.studio-app-shell .studio-nav {\n  position: relative;')
  })

  it('keeps public body overflow from clipping and locks Studio html and body', () => {
    expect(GLOBALS).toContain('body {\n  overflow-x: visible;\n  overflow-y: visible;')
    expect(GLOBALS).toContain('html {\n  overflow-x: clip;\n  overflow-y: auto;')
    expect(GLOBALS).not.toContain('body {\n  overflow-x: clip;')

    const phone = mediaBlock(GLOBALS, '@media (max-width: 768px), (display-mode: standalone)')
    expect(phone).toContain('body {\n    overflow-x: visible;\n    overflow-y: visible;')
    expect(phone).not.toContain('body {\n    overflow-x: clip;')
    expect(GLOBALS).toContain('html.studio-app-shell,\nhtml.studio-app-shell body {\n  height: 100dvh;')
    expect(GLOBALS).toContain('overflow-y: auto;\n  -webkit-overflow-scrolling: touch;')
    expect(GLOBALS).toContain(
      'padding-bottom: calc(var(--studio-tabbar-height) + var(--tap) + var(--safe-area-bottom));',
    )
  })

  it('keeps the studio tab bar and save bar padding variables', () => {
    expect(GLOBALS).toContain('--studio-tabbar-height: calc(53px + max(10px, var(--safe-area-bottom)));')
    expect(GLOBALS).toContain('--studio-savebar-height: 60px;')
    expect(GLOBALS).toContain(
      '.site-shell:has(.studio-nav) .site-footer {\n  padding-bottom: calc(148px + var(--safe-area-bottom));\n}',
    )
    expect(GLOBALS).toContain(
      'padding-bottom: calc(var(--studio-savebar-height) + var(--studio-tabbar-height) + 28px);',
    )
  })
})
