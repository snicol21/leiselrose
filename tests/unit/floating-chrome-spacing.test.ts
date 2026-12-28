import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
] as const
const INSET_VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
] as const

function cssWithoutComments(css: string) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

function firstBlock(css: string, selector: string) {
  const source = cssWithoutComments(css)
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = source.match(new RegExp(`${escaped}\\s*\\{([^{}]*)\\}`))
  return match?.[1] ?? ''
}

function mediaBlock(css: string, query: string) {
  const source = cssWithoutComments(css)
  const start = source.indexOf(query)
  if (start < 0) return ''
  const open = source.indexOf('{', start)
  if (open < 0) return ''
  let depth = 0
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1
    if (source[index] === '}') {
      depth -= 1
      if (depth === 0) return source.slice(open + 1, index)
    }
  }
  return ''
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

function chromeFixtureHtml() {
  return `<!DOCTYPE html>
<html data-pwa-standalone="true">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>${GLOBALS}</style>
  </head>
  <body class="has-studio-nav">
    <div class="site-shell">
      <header class="site-header is-scrolled">
        <div class="site-header-inner">Leisel Rose</div>
        <div class="nav-drawer is-open" id="site-menu">
          <div class="nav-drawer-inner">
            <a class="nav-link" href="/my-nails">My Nails</a>
            <a class="nav-link" href="/studio">Studio</a>
          </div>
        </div>
      </header>
      <div class="site-scroll">
        <main class="site-main wrap">
          <p class="lede">Floating chrome spacing fixture</p>
        </main>
      </div>
      <nav class="studio-nav" aria-label="Studio"></nav>
      <button class="back-to-top is-visible" type="button" aria-label="Back to top"></button>
      <button class="floating-back is-visible" type="button" aria-label="Go back"></button>
    </div>
    <div class="toast-stack" aria-live="polite">
      <div class="toast"><p>Saved</p></div>
    </div>
  </body>
</html>`
}

function publicChromeFixtureHtml() {
  return `<!DOCTYPE html>
<html data-pwa-standalone="true">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>${GLOBALS}</style>
  </head>
  <body>
    <div class="site-shell">
      <header class="site-header">
        <div class="site-header-inner">Leisel Rose</div>
      </header>
      <div class="site-scroll">
        <main class="site-main wrap">
          <p class="lede">Public floating chrome fixture</p>
        </main>
      </div>
      <button class="back-to-top is-visible" type="button" aria-label="Back to top"></button>
      <button class="floating-back is-visible" type="button" aria-label="Go back"></button>
    </div>
  </body>
</html>`
}

describe('floating chrome spacing rules', () => {
  it('separates the open mobile drawer from the header hairline', () => {
    const drawer = firstBlock(GLOBALS, '.nav-drawer')
    expect(drawer).toContain('margin: 4px auto 12px;')
    expect(drawer).not.toContain('margin: 0 auto 12px;')
  })

  it('lifts studio back-to-top and toasts above the mobile tab bar', () => {
    const mobile = mediaBlock(GLOBALS, '@media (max-width: 768px), (display-mode: standalone)')
    expect(mobile).toContain(
      'body.has-studio-nav .back-to-top,\n  .site-shell:has(.studio-nav) .back-to-top,\n  body.has-studio-nav .floating-back,\n  .site-shell:has(.studio-nav) .floating-back {\n    bottom: calc(74px + max(10px, env(safe-area-inset-bottom, 0px)));\n  }',
    )
    expect(mobile).toContain(
      'body.has-studio-nav .toast-stack,\n  .site-shell:has(.studio-nav) .toast-stack {\n    bottom: calc(74px + max(10px, env(safe-area-inset-bottom, 0px)));\n  }',
    )
    expect(mobile).not.toContain('bottom: calc(64px + max(10px, env(safe-area-inset-bottom, 0px)));')
  })

  it('uses the same horizontal edge inset for floating back and back-to-top', () => {
    expect(GLOBALS).toContain('--floating-chrome-gap: 4px;')
    expect(GLOBALS).toContain('--floating-chrome-edge-inset:')
    expect(GLOBALS).toContain(
      '(100% - min(100% - (var(--gutter) * 2), var(--max))) / 2 + var(--floating-chrome-gap)',
    )
    expect(GLOBALS).toContain(
      '.back-to-top { right: max(var(--floating-chrome-edge-inset), var(--safe-area-right)); }',
    )
    expect(GLOBALS).toContain(
      '.floating-back { left: max(var(--floating-chrome-edge-inset), var(--safe-area-left)); }',
    )
    expect(GLOBALS).toContain('bottom: calc(env(safe-area-inset-bottom, 0px) + 0.75rem);')
    expect(GLOBALS).toContain('.floating-back { display: none; }')
    expect(GLOBALS).toContain('html[data-pwa-standalone="true"] .floating-back { display: inline-flex; }')
    expect(GLOBALS).not.toContain('.back-to-top { right: max(16px, env(safe-area-inset-right, 0px)); }')
    expect(GLOBALS).not.toContain('.back-breadcrumb-bar')
    expect(GLOBALS).not.toContain('.back-breadcrumb-back')
  })
})

describe('floating chrome spacing at phone widths', () => {
  let browser: Browser

  beforeAll(async () => {
    browser = await launchBrowser()
  }, 60000)

  afterAll(async () => {
    await browser?.close()
  })

  it('keeps the open drawer inside 390px and 320px', async () => {
    const failures: string[] = []

    for (const viewport of VIEWPORTS) {
      const page = await browser.newPage({ viewport })
      await page.setContent(chromeFixtureHtml(), { waitUntil: 'load' })
      const report = await page.evaluate(() => {
        const viewportWidth = window.innerWidth
        const doc = document.documentElement
        const drawer = document.querySelector('.nav-drawer') as HTMLElement
        const header = document.querySelector('.site-header') as HTMLElement
        const drawerBox = drawer.getBoundingClientRect()
        const headerBox = header.getBoundingClientRect()
        const drawerStyle = getComputedStyle(drawer)

        return {
          viewportWidth,
          scrollWidth: Math.max(doc.scrollWidth, document.body.scrollWidth),
          drawerTopGap: drawerBox.top - headerBox.bottom,
          drawerMarginTop: drawerStyle.marginTop,
          drawerLeft: drawerBox.left,
          drawerRight: drawerBox.right,
        }
      })

      if (report.scrollWidth > report.viewportWidth) {
        failures.push(
          `${viewport.width}x${viewport.height}: scrollWidth ${report.scrollWidth} > innerWidth ${report.viewportWidth}`,
        )
      }
      if (report.drawerMarginTop !== '4px') {
        failures.push(`${viewport.width}x${viewport.height}: drawer margin-top=${report.drawerMarginTop}`)
      }
      if (report.drawerLeft < -1 || report.drawerRight > report.viewportWidth + 1) {
        failures.push(
          `${viewport.width}x${viewport.height}: drawer overflow left=${Math.round(report.drawerLeft)} right=${Math.round(report.drawerRight)}`,
        )
      }

      await page.close()
    }

    expect(failures).toEqual([])
  }, 60000)

  it('matches floating-back left inset to back-to-top right inset without clipping the tab bar', async () => {
    const failures: string[] = []

    for (const viewport of INSET_VIEWPORTS) {
      const page = await browser.newPage({ viewport })
      await page.setContent(chromeFixtureHtml(), { waitUntil: 'load' })
      const report = await page.evaluate(() => {
        const viewportWidth = window.innerWidth
        const button = document.querySelector('.back-to-top') as HTMLElement
        const back = document.querySelector('.floating-back') as HTMLElement
        const nav = document.querySelector('.studio-nav') as HTMLElement
        const buttonBox = button.getBoundingClientRect()
        const backBox = back.getBoundingClientRect()
        const navBox = nav.getBoundingClientRect()
        const buttonStyle = getComputedStyle(button)
        return {
          viewportWidth,
          buttonRightInset: viewportWidth - buttonBox.right,
          buttonLeft: buttonBox.left,
          buttonRight: buttonBox.right,
          buttonBottom: buttonBox.bottom,
          buttonTop: buttonBox.top,
          backLeft: backBox.left,
          backBottom: backBox.bottom,
          backTop: backBox.top,
          backRight: backBox.right,
          navTop: navBox.top,
          navVisible: navBox.height > 0 && getComputedStyle(nav).display !== 'none',
          buttonRightCss: buttonStyle.right,
        }
      })

      const label = `${viewport.width}x${viewport.height}`
      if (report.buttonLeft < -0.5 || report.buttonRight > report.viewportWidth + 0.5) {
        failures.push(
          `${label}: back-to-top clipped left=${report.buttonLeft} right=${report.buttonRight}`,
        )
      }
      if (report.buttonTop < -0.5) {
        failures.push(`${label}: back-to-top clipped top=${report.buttonTop}`)
      }
      if (viewport.width <= 768 && report.navVisible && report.buttonBottom > report.navTop + 0.5) {
        failures.push(
          `${label}: back-to-top overlaps tab bar buttonBottom=${report.buttonBottom} navTop=${report.navTop}`,
        )
      }
      if (Math.abs(report.backLeft - report.buttonRightInset) > 0.5) {
        failures.push(
          `${label}: floating-back left ${report.backLeft} != back-to-top right inset ${report.buttonRightInset}`,
        )
      }
      if (Math.abs(report.backBottom - report.buttonBottom) > 0.5) {
        failures.push(
          `${label}: floating buttons misaligned backBottom=${report.backBottom} topBottom=${report.buttonBottom}`,
        )
      }
      if (report.backLeft < -0.5 || report.backRight > report.viewportWidth + 0.5) {
        failures.push(`${label}: floating-back clipped left=${report.backLeft} right=${report.backRight}`)
      }
      if (viewport.width <= 768 && report.navVisible && report.backBottom > report.navTop + 0.5) {
        failures.push(
          `${label}: floating-back overlaps tab bar backBottom=${report.backBottom} navTop=${report.navTop}`,
        )
      }

      await page.close()
    }

    expect(failures).toEqual([])
  }, 60000)

  it('lowers public floating buttons to the safe-area edge and keeps them mirrored', async () => {
    const failures: string[] = []

    for (const viewport of VIEWPORTS) {
      const page = await browser.newPage({ viewport })
      await page.setContent(publicChromeFixtureHtml(), { waitUntil: 'load' })
      const report = await page.evaluate(() => {
        const top = document.querySelector('.back-to-top') as HTMLElement
        const back = document.querySelector('.floating-back') as HTMLElement
        const topBox = top.getBoundingClientRect()
        const backBox = back.getBoundingClientRect()
        const topStyle = getComputedStyle(top)
        const backStyle = getComputedStyle(back)
        return {
          viewportHeight: window.innerHeight,
          viewportWidth: window.innerWidth,
          topBottomCss: topStyle.bottom,
          backBottomCss: backStyle.bottom,
          topBottom: topBox.bottom,
          backBottom: backBox.bottom,
          topRightInset: window.innerWidth - topBox.right,
          backLeft: backBox.left,
          topHeight: topBox.height,
          backHeight: backBox.height,
          topWidth: topBox.width,
          backWidth: backBox.width,
        }
      })

      const label = `${viewport.width}x${viewport.height}`
      const expectedBottom = viewport.height - 12
      if (Math.abs(report.topBottom - expectedBottom) > 1) {
        failures.push(`${label}: back-to-top bottom ${report.topBottom} != ${expectedBottom} (css ${report.topBottomCss})`)
      }
      if (Math.abs(report.backBottom - report.topBottom) > 0.5) {
        failures.push(`${label}: floating-back bottom ${report.backBottom} != back-to-top ${report.topBottom}`)
      }
      if (Math.abs(report.backLeft - report.topRightInset) > 0.5) {
        failures.push(`${label}: floating-back left ${report.backLeft} != right inset ${report.topRightInset}`)
      }
      if (report.topWidth < 44 || report.topHeight < 44 || report.backWidth < 44 || report.backHeight < 44) {
        failures.push(`${label}: tap target too small`)
      }

      await page.close()
    }

    expect(failures).toEqual([])
  }, 60000)

  it('hides floating back in a regular browser while keeping back-to-top low', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    await page.setContent(
      publicChromeFixtureHtml().replace(' data-pwa-standalone="true"', ''),
      { waitUntil: 'load' },
    )
    const report = await page.evaluate(() => {
      const top = document.querySelector('.back-to-top') as HTMLElement
      const back = document.querySelector('.floating-back') as HTMLElement
      const topBox = top.getBoundingClientRect()
      return {
        backDisplay: getComputedStyle(back).display,
        topDisplay: getComputedStyle(top).display,
        topBottom: topBox.bottom,
        viewportHeight: window.innerHeight,
      }
    })
    expect(report.backDisplay).toBe('none')
    expect(report.topDisplay).not.toBe('none')
    expect(Math.abs(report.topBottom - (report.viewportHeight - 12))).toBeLessThanOrEqual(1)
    await page.close()
  }, 60000)
})
