import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const FRONTEND = path.join(ROOT, 'src/app/(frontend)')
const GLOBALS = readFileSync(path.join(FRONTEND, 'globals.css'), 'utf8')

const AUDITED_ROUTES = [
  '/',
  '/lookbook',
  '/lookbook/[id]',
  '/sets/[id]',
  '/my-nails',
  '/login',
  '/refer/[code]',
  '/receipt/[shareToken]',
  '/invite/[token]',
  '/studio',
  '/studio/sets',
  '/studio/sets/new',
  '/studio/sets/[id]',
  '/studio/clients',
  '/studio/clients/[id]',
  '/studio/clients/[id]/preview',
  '/studio/appointments',
  '/studio/activity',
  '/studio/sms',
  '/studio/admins',
  '/legal',
] as const

function walk(dir: string): string[] {
  const entries = readdirSync(dir)
  const files: string[] = []
  for (const entry of entries) {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) files.push(...walk(full))
    else files.push(full)
  }
  return files
}

function mediaBlock(css: string, query: string): string {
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
  throw new Error(`Unclosed media block for ${query}`)
}

describe('shared iOS PWA scroll shell', () => {
  it('keeps the mobile and standalone scroller free of stale WebKit tile triggers', () => {
    const mobile = mediaBlock(GLOBALS, '@media (max-width: 768px), (display-mode: standalone)')
    expect(mobile).toContain('.site-scroll {')
    expect(mobile).toContain('overflow-y: auto;')
    expect(mobile).toContain('background-color: #0b0a0c;')
    expect(mobile).not.toContain('-webkit-overflow-scrolling: touch;')
    expect(mobile).toContain('.page-enter,\n  .lookbook-photos {\n    animation-name: page-enter-fade;\n  }')
    expect(GLOBALS).toContain('@keyframes page-enter-fade {\n  from { opacity: 0; }\n  to { opacity: 1; }\n}')
    expect(GLOBALS).toContain('.site-shell {\n    position: fixed;')
    expect(GLOBALS).toContain('.site-main.is-route-pending > :not(.route-pending-skeleton),')
  })

  it('uses one shared frontend layout and template for every audited route', () => {
    const layout = readFileSync(path.join(FRONTEND, 'layout.tsx'), 'utf8')
    const template = readFileSync(path.join(FRONTEND, 'template.tsx'), 'utf8')
    const studioLayout = readFileSync(path.join(FRONTEND, 'studio/layout.tsx'), 'utf8')
    const pageFiles = walk(FRONTEND).filter((file) => file.endsWith(`${path.sep}page.tsx`))
    const layoutFiles = walk(FRONTEND).filter((file) => file.endsWith(`${path.sep}layout.tsx`))

    expect(layout).toContain('className="site-shell"')
    expect(layout).toContain('className="site-scroll"')
    expect(layout).toContain('data-scroll-root=""')
    expect(layout).toContain('<IosResumeRepaint />')
    expect(template).toContain('className="page-enter"')
    expect(studioLayout).toContain('className="studio-shell"')
    expect(studioLayout).not.toContain('site-scroll')
    expect(studioLayout).not.toContain('overflow')
    expect(layoutFiles.sort()).toEqual(
      [path.join(FRONTEND, 'layout.tsx'), path.join(FRONTEND, 'studio/layout.tsx')].sort(),
    )
    expect(pageFiles.length).toBeGreaterThanOrEqual(AUDITED_ROUTES.length)

    for (const file of pageFiles) {
      const source = readFileSync(file, 'utf8')
      expect(source, file).not.toContain('site-scroll')
      expect(source, file).not.toContain('data-scroll-root')
      expect(source, file).not.toContain('-webkit-overflow-scrolling')
      expect(source, file).not.toContain('content-visibility')
      expect(source, file).not.toMatch(/100vh|100dvh|position:\s*fixed/)
    }
  })
})
