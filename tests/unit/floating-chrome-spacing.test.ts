import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const BREADCRUMB = readFileSync(path.join(ROOT, 'src/components/back-breadcrumb.css'), 'utf8')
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
  const css = [GLOBALS, BREADCRUMB].join('\n')
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>${css}</style>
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
          <nav class="back-breadcrumb-bar" aria-label="Back and breadcrumbs">
            <button class="back-breadcrumb-back" type="button" aria-label="Back">Back</button>
            <ol class="back-breadcrumb-trail">
              <li>
                <a href="/sets">Sets</a>
              </li>
              <li class="back-breadcrumb-current">
                <span class="back-breadcrumb-sep" aria-hidden="true">/</span>
                <span>Christmas Storybook With A Very Long Set Title That Should Ellipsize</span>
              </li>
            </ol>
          </nav>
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
  const css = [GLOBALS, BREADCRUMB].join('\n')
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>${css}</style>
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
  it('offsets the breadcrumb pill from the header hairline and left edge', () => {
    const bar = firstBlock(BREADCRUMB, '.back-breadcrumb-bar')
    const desktop = mediaBlock(BREADCRUMB, '@media (min-width: 769px) and (display-mode: browser)')
    const trailLink = firstBlock(BREADCRUMB, '.back-breadcrumb-trail a')

    expect(bar).toContain('top: 4px;')
    expect(bar).toContain('margin: 0 0 14px var(--floating-chrome-gap, 4px);')
    expect(bar).toContain('max-width: calc(100% - (var(--floating-chrome-gap, 4px) * 2));')
    expect(bar).not.toContain('top: 0;')
    expect(bar).not.toContain('max-width: 100%;')
    expect(desktop).toContain('top: calc(68px + var(--safe-area-top) + 4px);')
    expect(trailLink).toContain('min-height: 44px;')
    expect(trailLink).toContain('padding: 0 4px;')
    expect(trailLink).not.toContain('min-width: 44px;')
  })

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

  it('uses the same horizontal edge inset for the breadcrumb pill and back-to-top button', () => {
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
    expect(GLOBALS).toContain('bottom: calc(16px + env(safe-area-inset-bottom, 0px));')
    expect(GLOBALS).not.toContain('.back-to-top { right: max(16px, env(safe-area-inset-right, 0px)); }')
    expect(BREADCRUMB).toContain('margin: 0 0 14px var(--floating-chrome-gap, 4px);')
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

  it('keeps the breadcrumb pill inside 390px and 320px without a short-link gap', async () => {
    const failures: string[] = []

    for (const viewport of VIEWPORTS) {
      const page = await browser.newPage({ viewport })
      await page.setContent(chromeFixtureHtml(), { waitUntil: 'load' })
      const report = await page.evaluate(() => {
        const viewportWidth = window.innerWidth
        const doc = document.documentElement
        const bar = document.querySelector('.back-breadcrumb-bar') as HTMLElement
        const wrap = document.querySelector('.site-main.wrap') as HTMLElement
        const sets = document.querySelector('.back-breadcrumb-trail a') as HTMLElement
        const drawer = document.querySelector('.nav-drawer') as HTMLElement
        const header = document.querySelector('.site-header') as HTMLElement
        const barBox = bar.getBoundingClientRect()
        const wrapBox = wrap.getBoundingClientRect()
        const setsBox = sets.getBoundingClientRect()
        const drawerBox = drawer.getBoundingClientRect()
        const headerBox = header.getBoundingClientRect()
        const barStyle = getComputedStyle(bar)
        const setsStyle = getComputedStyle(sets)
        const drawerStyle = getComputedStyle(drawer)

        return {
          viewportWidth,
          scrollWidth: Math.max(doc.scrollWidth, document.body.scrollWidth),
          barLeft: barBox.left,
          barRight: barBox.right,
          wrapLeft: wrapBox.left,
          wrapRight: wrapBox.right,
          barMarginLeft: barStyle.marginLeft,
          barMaxWidth: barStyle.maxWidth,
          barTop: barStyle.top,
          setsWidth: setsBox.width,
          setsHeight: setsBox.height,
          setsMinWidth: setsStyle.minWidth,
          setsPaddingLeft: setsStyle.paddingLeft,
          setsPaddingRight: setsStyle.paddingRight,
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
      if (report.barLeft < -1 || report.barRight > report.viewportWidth + 1) {
        failures.push(
          `${viewport.width}x${viewport.height}: breadcrumb overflow left=${Math.round(report.barLeft)} right=${Math.round(report.barRight)}`,
        )
      }
      if (report.barLeft + 0.5 < report.wrapLeft + 4) {
        failures.push(
          `${viewport.width}x${viewport.height}: breadcrumb left inset ${report.barLeft - report.wrapLeft} < 4px`,
        )
      }
      if (report.barRight > report.wrapRight + 1) {
        failures.push(
          `${viewport.width}x${viewport.height}: breadcrumb right=${Math.round(report.barRight)} wrapRight=${Math.round(report.wrapRight)}`,
        )
      }
      if (report.barMarginLeft !== '4px' || report.barTop !== '4px') {
        failures.push(
          `${viewport.width}x${viewport.height}: computed breadcrumb marginLeft=${report.barMarginLeft} top=${report.barTop}`,
        )
      }
      if (report.setsMinWidth !== '0px' && report.setsMinWidth !== 'auto') {
        failures.push(`${viewport.width}x${viewport.height}: Sets min-width=${report.setsMinWidth}`)
      }
      if (report.setsWidth >= 44) {
        failures.push(`${viewport.width}x${viewport.height}: Sets link still padded to ${report.setsWidth}px`)
      }
      if (report.setsHeight < 44) {
        failures.push(`${viewport.width}x${viewport.height}: Sets tap height ${report.setsHeight}`)
      }
      if (report.setsPaddingLeft !== '4px' || report.setsPaddingRight !== '4px') {
        failures.push(
          `${viewport.width}x${viewport.height}: Sets padding ${report.setsPaddingLeft} ${report.setsPaddingRight}`,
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

  it('matches breadcrumb left inset to back-to-top right inset without clipping the tab bar', async () => {
    const failures: string[] = []

    for (const viewport of INSET_VIEWPORTS) {
      const page = await browser.newPage({ viewport })
      await page.setContent(chromeFixtureHtml(), { waitUntil: 'load' })
      const report = await page.evaluate(() => {
        const viewportWidth = window.innerWidth
        const bar = document.querySelector('.back-breadcrumb-bar') as HTMLElement
        const button = document.querySelector('.back-to-top') as HTMLElement
        const back = document.querySelector('.floating-back') as HTMLElement
        const nav = document.querySelector('.studio-nav') as HTMLElement
        const barBox = bar.getBoundingClientRect()
        const buttonBox = button.getBoundingClientRect()
        const backBox = back.getBoundingClientRect()
        const navBox = nav.getBoundingClientRect()
        const buttonStyle = getComputedStyle(button)
        return {
          viewportWidth,
          barLeft: barBox.left,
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
      if (Math.abs(report.barLeft - report.buttonRightInset) > 0.5) {
        failures.push(
          `${label}: breadcrumb left ${report.barLeft} != back-to-top right inset ${report.buttonRightInset} (css right=${report.buttonRightCss})`,
        )
      }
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
      const expectedBottom = viewport.height - 16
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
})
