import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const CSS_FILES = [
  'src/app/(frontend)/globals.css',
  'src/app/(frontend)/studio-track-c.css',
  'src/components/public-ux.css',
  'src/components/SetPhotoGrid.module.css',
  'src/components/StudioSetUx.module.css',
  'src/components/back-breadcrumb.css',
]

const REPEATING_SELECTORS = [
  '.card-action',
  '.card-edit',
  '.card-photo-actions',
  '.card',
  '.set-card',
  '.set-media',
  '.card-photo',
  '.photo-open',
  '.tag',
  '.chip',
  '.video-badge',
  '.card-tag-row',
  '.set-row-media',
  '.history-thumb',
]

const GPU_PROPS = [
  'backdrop-filter',
  '-webkit-backdrop-filter',
  'translate3d',
  'backface-visibility',
  '-webkit-backface-visibility',
  'will-change',
]

function cssWithoutComments(css: string) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

function selectorMatches(part: string, selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[\\s>+~])${escaped}(?=$|[\\s>+~:.#\\[])`).test(part)
}

function blocksForSelector(css: string, selector: string) {
  const source = cssWithoutComments(css)
  const blocks: string[] = []
  const pattern = /([^{}]+)\{([^{}]*)\}/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(source))) {
    const selectors = match[1]
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
    if (selectors.some((part) => selectorMatches(part, selector))) {
      blocks.push(match[2])
    }
  }
  return blocks
}

async function launchBrowser(): Promise<Browser> {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/local/bin/google-chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter((value): value is string => Boolean(value))

  for (const executablePath of candidates) {
    try {
      return await chromium.launch({
        executablePath,
        args: ['--no-sandbox', '--disable-gpu'],
      })
    } catch {
      // Try the next installed browser before falling back to Playwright Chromium.
    }
  }

  return await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] })
}

function lookbookFixtureHtml() {
  const cards = Array.from({ length: 75 }, (_, index) => {
    const loading = index < 4 ? 'eager' : 'lazy'
    const priority = index < 4 ? 'high' : 'low'
    return `<article class="card">
      <div class="card-media">
        <button class="photo-open" type="button">
          <span class="set-media">
            <img class="card-photo" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" alt="Set ${index + 1}" width="480" height="640" loading="${loading}" decoding="async" fetchpriority="${priority}" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
          </span>
        </button>
        <div class="card-photo-actions">
          <button class="card-action" type="button" aria-label="Share set ${index + 1}"></button>
          <a class="card-action card-edit" href="/studio/sets/${index + 1}" aria-label="Edit set"></a>
        </div>
      </div>
      <div class="card-body">
        <h2>Set ${index + 1}</h2>
        <div class="tag-row card-tag-row"><span class="tag">Holiday</span></div>
      </div>
    </article>`
  }).join('\n')

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>${GLOBALS}</style>
  </head>
  <body>
    <div class="site-shell">
      <header class="site-header"><div class="site-header-inner">Lookbook</div></header>
      <main class="site-main wrap">
        <div class="card-grid lookbook-grid">${cards}</div>
      </main>
    </div>
  </body>
</html>`
}

describe('iOS lookbook memory safeguards', () => {
  it('keeps repeating card selectors free of backdrop-filter and compositor hints', () => {
    const failures: string[] = []
    for (const file of CSS_FILES) {
      const css = readFileSync(path.join(ROOT, file), 'utf8')
      for (const selector of REPEATING_SELECTORS) {
        for (const block of blocksForSelector(css, selector)) {
          for (const prop of GPU_PROPS) {
            if (block.includes(prop)) failures.push(`${file} ${selector} uses ${prop}`)
          }
        }
      }
    }
    expect(failures).toEqual([])
  })

  it('keeps Liquid Glass blur on singleton chrome only', () => {
    expect(GLOBALS).toContain('.site-header::before')
    expect(GLOBALS).toMatch(/\.site-header::before \{[\s\S]*?backdrop-filter: var\(--glass-blur\);/)
    expect(GLOBALS).toMatch(/\.nav-drawer \{[\s\S]*?backdrop-filter: var\(--glass-blur\);/)
    expect(GLOBALS).not.toMatch(/\.card-action[\s\S]{0,400}backdrop-filter/)
    expect(GLOBALS).not.toMatch(/\.card-edit[\s\S]{0,400}backdrop-filter/)
  })

  it('uses one shared CardTagRow observer and skips redundant setState', () => {
    const source = readFileSync(path.join(ROOT, 'src/components/CardTagRow.tsx'), 'utf8')
    expect(source).toContain('let sharedObserver: ResizeObserver | null = null')
    expect(source).toContain('setVisibleCount((current) => (current === next ? current : next))')
    expect(source).not.toContain('new ResizeObserver(update)')
    expect(source).not.toContain('\u2014')
  })
})

describe('lookbook fixture at iPhone width', () => {
  let browser: Browser

  beforeAll(async () => {
    browser = await launchBrowser()
  }, 60000)

  afterAll(async () => {
    await browser?.close()
  })

  it('renders 75 cards at 390x844 without GPU card filters or eager offscreen images', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })

    await page.setContent(lookbookFixtureHtml(), { waitUntil: 'load' })
    const report = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.card')]
      const images = [...document.querySelectorAll('img.card-photo')] as HTMLImageElement[]
      const actions = [...document.querySelectorAll('.card-action, .card-edit')] as HTMLElement[]
      const actionStyles = actions.map((node) => {
        const style = getComputedStyle(node)
        return {
          backdrop: style.backdropFilter || style.getPropertyValue('-webkit-backdrop-filter'),
          willChange: style.willChange,
          backface: style.backfaceVisibility,
        }
      })
      return {
        cardCount: cards.length,
        imageCount: images.length,
        actionCount: actions.length,
        nodeCount: document.querySelectorAll('*').length,
        eager: images.filter((img) => img.loading === 'eager').length,
        lazy: images.filter((img) => img.loading === 'lazy').length,
        decoding: images.every((img) => img.decoding === 'async'),
        naturalWidths: images.slice(0, 4).map((img) => img.naturalWidth),
        gpuButtons: actionStyles.filter(
          (style) =>
            (style.backdrop && style.backdrop !== 'none') ||
            (style.willChange && style.willChange !== 'auto') ||
            style.backface === 'hidden',
        ).length,
        overflowX: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      }
    })

    expect(errors).toEqual([])
    expect(report.cardCount).toBe(75)
    expect(report.imageCount).toBe(75)
    expect(report.actionCount).toBe(150)
    expect(report.eager).toBe(4)
    expect(report.lazy).toBe(71)
    expect(report.decoding).toBe(true)
    expect(report.gpuButtons).toBe(0)
    expect(report.naturalWidths.every((width) => width > 0)).toBe(true)
    expect(report.overflowX).toBeLessThanOrEqual(1)
    expect(report.nodeCount).toBeGreaterThan(75)
    await page.close()
  }, 60000)
})
