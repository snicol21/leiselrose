import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { shouldStartRouteProgress, type RouteClickIntent } from '../../src/lib/route-progress'

const ROOT = path.resolve(__dirname, '../..')
const FRONTEND = path.join(ROOT, 'src/app/(frontend)')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

function walkFiles(dir: string, match: (file: string) => boolean, files: string[] = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(full, match, files)
      continue
    }
    if (entry.isFile() && match(full)) files.push(full)
  }
  return files
}

function intent(overrides: Partial<RouteClickIntent> = {}): RouteClickIntent {
  return {
    href: '/lookbook',
    currentUrl: 'https://leiselrose.com/',
    origin: 'https://leiselrose.com',
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    target: null,
    download: false,
    ...overrides,
  }
}

describe('shared scroll shell invariants', () => {
  it('keeps every frontend page on the shared layout shell and page-enter template', () => {
    const layout = read('src/app/(frontend)/layout.tsx')
    const template = read('src/app/(frontend)/template.tsx')
    const studioLayout = read('src/app/(frontend)/studio/layout.tsx')

    expect(layout).toContain('className="site-shell"')
    expect(layout).toContain('className="site-scroll"')
    expect(layout).toContain('data-scroll-root=""')
    expect(template).toContain('className="page-enter"')
    expect(studioLayout).toContain('className="studio-shell"')

    const pages = walkFiles(FRONTEND, (file) => file.endsWith(`${path.sep}page.tsx`))
    expect(pages.length).toBeGreaterThan(10)

    for (const file of pages) {
      const source = readFileSync(file, 'utf8')
      const rel = path.relative(ROOT, file)
      expect(source, rel).not.toContain('100vh')
      expect(source, rel).not.toContain('content-visibility')
      expect(source, rel).not.toContain('-webkit-overflow-scrolling')
      expect(source, rel).not.toContain('site-shell')
      expect(source, rel).not.toContain('data-scroll-root')
    }
  })

  it('keeps page stylesheets from adding a viewport lock or overflow clip', () => {
    const pageCss = walkFiles(
      FRONTEND,
      (file) => file.endsWith('.css') && !file.endsWith(`${path.sep}globals.css`),
    )

    for (const file of pageCss) {
      const source = readFileSync(file, 'utf8')
      const rel = path.relative(ROOT, file)
      expect(source, rel).not.toContain('100vh')
      expect(source, rel).not.toContain('content-visibility')
      expect(source, rel).not.toContain('-webkit-overflow-scrolling: touch')
    }
  })

  it('documents the shared shell selectors in globals without editing that file', () => {
    const css = read('src/app/(frontend)/globals.css')
    expect(css).toContain('.site-shell {')
    expect(css).toContain('.site-scroll {')
    expect(css).toContain('.page-enter {')
    expect(read('src/lib/scroll-root.ts')).toContain("[data-scroll-root]")
    // PR #103 owns the iOS PWA clip fix in globals.css. Do not fail main if
    // .site-scroll still declares -webkit-overflow-scrolling: touch there.
  })
})

describe('same-page hash link invariants', () => {
  it('ignores current-route hash clicks so legal jump pills cannot start route progress', () => {
    expect(
      shouldStartRouteProgress(
        intent({ href: '#privacy', currentUrl: 'https://leiselrose.com/legal' }),
      ),
    ).toBe(false)
    expect(
      shouldStartRouteProgress(intent({ href: '#sms', currentUrl: 'https://leiselrose.com/legal' })),
    ).toBe(false)
    expect(
      shouldStartRouteProgress(
        intent({ href: '#terms', currentUrl: 'https://leiselrose.com/legal' }),
      ),
    ).toBe(false)
    expect(
      shouldStartRouteProgress(
        intent({ href: '/legal#privacy', currentUrl: 'https://leiselrose.com/legal' }),
      ),
    ).toBe(false)
    expect(
      shouldStartRouteProgress(
        intent({ href: '/legal#sms', currentUrl: 'https://leiselrose.com/legal#privacy' }),
      ),
    ).toBe(false)
  })

  it('keeps NavigationSkeleton and RouteProgress on the shared hash-safe click helper', () => {
    const skeleton = read('src/components/NavigationSkeleton.tsx')
    const progress = read('src/components/RouteProgress.tsx')
    const helper = read('src/lib/route-progress.ts')

    expect(helper).toContain('export function isSamePageHashLink')
    expect(helper).toContain('if (isSamePageHashLink(intent.href, intent.currentUrl)) return false')
    expect(skeleton).toContain('shouldStartRouteProgress')
    expect(skeleton).toContain('isSameDocumentHashChange')
    expect(skeleton).toContain("window.addEventListener('hashchange', onHashChange)")
    expect(progress).toContain('shouldStartRouteProgress')
  })
})

describe('locked brand artwork invariants', () => {
  it('keeps the wordmark and 512 icon on disk and referenced by the shell', () => {
    const wordmark = path.join(ROOT, 'public/brand/leisel-rose-wordmark.png')
    const icon = path.join(ROOT, 'public/icons/icon-512.png')

    expect(existsSync(wordmark)).toBe(true)
    expect(existsSync(icon)).toBe(true)
    expect(statSync(wordmark).size).toBeGreaterThan(1000)
    expect(statSync(icon).size).toBeGreaterThan(1000)

    expect(read('src/components/Logo.tsx')).toContain('/brand/leisel-rose-wordmark.png')
    expect(read('src/app/(frontend)/(home)/page.tsx')).toContain('/brand/leisel-rose-wordmark.png')
    expect(read('src/lib/og-assets.ts')).toContain('public/brand/leisel-rose-wordmark.png')
    expect(read('src/app/(frontend)/layout.tsx')).toContain('/icons/icon-512.png')
    expect(read('src/app/manifest.ts')).toContain('/icons/icon-512.png')
  })
})
