import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  disclosureClassName,
  lookbookFilterPanelState,
  prefersReducedMotion,
  presenceClassName,
  surfaceExitDelayMs,
} from '../../src/lib/surface-transition'

const ROOT = path.resolve(__dirname, '../..')
const LOOKBOOK = readFileSync(path.join(ROOT, 'src/components/LookbookBrowser.tsx'), 'utf8')
const FILTERS_EXPANDER = readFileSync(path.join(ROOT, 'src/components/FiltersExpander.tsx'), 'utf8')
const PUBLIC_UX = readFileSync(path.join(ROOT, 'src/components/public-ux.css'), 'utf8')
const TRANSITIONS = readFileSync(path.join(ROOT, 'src/components/transitions.css'), 'utf8')
const LAYOUT = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const HEADER = readFileSync(path.join(ROOT, 'src/components/SiteHeaderClient.tsx'), 'utf8')
const STUDIO_NAV = readFileSync(path.join(ROOT, 'src/components/StudioNav.tsx'), 'utf8')
const SHARE_SHEET = readFileSync(path.join(ROOT, 'src/components/ShareNailsSheet.tsx'), 'utf8')
const TAG_PICKER = readFileSync(path.join(ROOT, 'src/components/TagPickerSheet.tsx'), 'utf8')
const SAVE_BAR = readFileSync(path.join(ROOT, 'src/components/StickySaveBar.tsx'), 'utf8')
const ROLE_SETTINGS = readFileSync(path.join(ROOT, 'src/components/RoleSettings.tsx'), 'utf8')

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
    }
  }

  return await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] })
}

function fixtureHtml() {
  return `<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      :root { --ease: cubic-bezier(0.22, 1, 0.36, 1); --line: rgba(244, 178, 161, 0.18); --gutter: 16px; --max: 1120px; }
      ${GLOBALS}
      ${TRANSITIONS}
      ${PUBLIC_UX}
      body { margin: 0; background: #0b0a0c; color: #fff; }
      .wrap { width: min(100% - 32px, 1120px); margin: 0 auto; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="lookbook-browser">
        <div class="lookbook-toolbar">
          <input class="search lookbook-search" />
          <button class="lookbook-filters-toggle" type="button" aria-expanded="false" aria-controls="lookbook-filter-panel">
            Filters
            <svg class="lookbook-filters-icon" viewBox="0 0 16 16" width="16" height="16"></svg>
          </button>
        </div>
        <p class="lookbook-count">2 sets</p>
        <div
          id="lookbook-filter-panel"
          class="lookbook-filter-panel"
          aria-hidden="true"
          inert
        >
          <div class="lookbook-filter-panel-inner">
            <div class="lookbook-filter-panel-body">
              <div class="chip-row"><button class="chip" type="button">Leisel's pick</button></div>
              <div class="lookbook-filter-actions">
                <span></span>
                <button class="lookbook-filters-done" type="button">Done</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="nav-drawer" id="site-menu" aria-hidden="true" inert>
        <div class="nav-drawer-inner">
          <a class="nav-link" href="/my-nails">My nails</a>
        </div>
      </div>
    </div>
  </body>
</html>`
}

describe('surface transition helpers', () => {
  it('keeps a collapsed lookbook panel hidden from assistive tech and keyboard focus', () => {
    expect(lookbookFilterPanelState(false)).toEqual({
      expanded: false,
      hidden: true,
      inert: true,
    })
    expect(lookbookFilterPanelState(true)).toEqual({
      expanded: true,
      hidden: false,
      inert: false,
    })
  })

  it('skips exit delay when reduced motion is requested', () => {
    expect(surfaceExitDelayMs(true)).toBe(0)
    expect(surfaceExitDelayMs(false)).toBe(200)
    expect(prefersReducedMotion({ matches: true })).toBe(true)
    expect(prefersReducedMotion({ matches: false })).toBe(false)
  })

  it('builds disclosure and presence class names for open and leaving states', () => {
    expect(disclosureClassName(false)).toBe('studio-disclosure')
    expect(disclosureClassName(true)).toBe('studio-disclosure is-open')
    expect(presenceClassName('share-sheet', true, false)).toBe('share-sheet is-open')
    expect(presenceClassName('share-sheet', false, true)).toBe('share-sheet is-leaving')
  })
})

describe('surface transition wiring', () => {
  it('keeps the lookbook filter panel mounted with matching aria and inert state', () => {
    expect(LOOKBOOK).toContain('FiltersToggle')
    expect(LOOKBOOK).toContain('FiltersPanel')
    expect(LOOKBOOK).toContain('panelId={FILTER_PANEL_ID}')
    expect(LOOKBOOK).toContain('filterToggleRef.current?.focus()')
    expect(FILTERS_EXPANDER).toContain('aria-expanded={panelState.expanded}')
    expect(FILTERS_EXPANDER).toContain('aria-controls={panelId}')
    expect(FILTERS_EXPANDER).toContain('aria-hidden={panelState.hidden}')
    expect(FILTERS_EXPANDER).toContain('inert={panelState.inert}')
    expect(FILTERS_EXPANDER).toContain('lookbook-filter-panel-inner')
    expect(FILTERS_EXPANDER).toContain('lookbook-filter-panel-body')
    expect(FILTERS_EXPANDER).toContain('lookbook-filters-icon')
    expect(FILTERS_EXPANDER).toContain('lookbook-filters-badge')
    expect(LOOKBOOK).not.toContain('\u2014')
    expect(FILTERS_EXPANDER).not.toContain('\u2014')
  })

  it('animates lookbook filters with grid rows, opacity, and reduced motion fallbacks', () => {
    expect(PUBLIC_UX).toContain('grid-template-rows: 0fr')
    expect(PUBLIC_UX).toContain('grid-template-rows: 1fr')
    expect(PUBLIC_UX).toContain('.lookbook-filters-toggle.is-open')
    expect(PUBLIC_UX).toContain('.lookbook-sort-option.is-active')
    expect(TRANSITIONS).toContain('rotate(180deg)')
    expect(PUBLIC_UX).toContain('lookbook-pill-in')
    expect(PUBLIC_UX).toContain('@media (prefers-reduced-motion: reduce)')
    expect(PUBLIC_UX).not.toContain('display: none')
    expect(PUBLIC_UX).not.toContain('\u2014')
  })

  it('loads shared enter and exit transitions without touching reserved chrome offsets', () => {
    expect(LAYOUT).toContain("@/components/transitions.css")
    expect(TRANSITIONS).toContain('.nav-drawer.is-open')
    expect(TRANSITIONS).toContain('.share-sheet.is-leaving')
    expect(TRANSITIONS).toContain('.studio-more.is-leaving')
    expect(TRANSITIONS).toContain('.studio-disclosure.is-open')
    expect(TRANSITIONS).toContain('@media (prefers-reduced-motion: reduce)')
    expect(TRANSITIONS).not.toContain('back-to-top')
    expect(TRANSITIONS).not.toContain('toast-stack')
    expect(TRANSITIONS).not.toContain('\u2014')
    expect(HEADER).toContain('inert={!menuOpen ? true : undefined}')
    expect(HEADER).toContain('aria-expanded={menuOpen}')
    expect(STUDIO_NAV).toContain('usePresence(')
    expect(STUDIO_NAV).toContain('moreOpen,')
    expect(STUDIO_NAV).toContain('onStudio ? SURFACE_TRANSITION_MS : 0')
    expect(SHARE_SHEET).toContain('usePresence(open)')
    expect(TAG_PICKER).toContain('usePresence(open)')
    expect(SAVE_BAR).toContain('usePresence(dirty)')
    expect(ROLE_SETTINGS).toContain('inert={!open ? true : undefined}')
  })
})

describe('lookbook filters at 390x844', () => {
  let browser: Browser

  beforeAll(async () => {
    browser = await launchBrowser()
  }, 60000)

  afterAll(async () => {
    await browser?.close()
  })

  it('opens and closes the filter panel without overflow or leftover focus traps', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    await page.setContent(fixtureHtml(), { waitUntil: 'load' })

    const collapsed = await page.evaluate(() => {
      const panel = document.getElementById('lookbook-filter-panel') as HTMLElement
      const inner = document.querySelector('.lookbook-filter-panel-inner') as HTMLElement
      const toggle = document.querySelector('.lookbook-filters-toggle') as HTMLButtonElement
      const done = document.querySelector('.lookbook-filters-done') as HTMLButtonElement
      done.focus()
      return {
        height: panel.getBoundingClientRect().height,
        innerHeight: inner.getBoundingClientRect().height,
        hidden: panel.getAttribute('aria-hidden'),
        inert: panel.hasAttribute('inert'),
        expanded: toggle.getAttribute('aria-expanded'),
        doneFocused: document.activeElement === done,
        overflowX: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      }
    })

    expect(collapsed.height).toBeLessThanOrEqual(1)
    expect(collapsed.innerHeight).toBeLessThanOrEqual(1)
    expect(collapsed.hidden).toBe('true')
    expect(collapsed.inert).toBe(true)
    expect(collapsed.expanded).toBe('false')
    expect(collapsed.doneFocused).toBe(false)
    expect(collapsed.overflowX).toBeLessThanOrEqual(1)

    await page.evaluate(() => {
      const panel = document.getElementById('lookbook-filter-panel') as HTMLElement
      const toggle = document.querySelector('.lookbook-filters-toggle') as HTMLButtonElement
      panel.classList.add('is-open')
      panel.removeAttribute('inert')
      panel.setAttribute('aria-hidden', 'false')
      toggle.classList.add('is-open')
      toggle.setAttribute('aria-expanded', 'true')
    })
    await page.waitForTimeout(240)

    const opened = await page.evaluate(() => {
      const panel = document.getElementById('lookbook-filter-panel') as HTMLElement
      const inner = document.querySelector('.lookbook-filter-panel-inner') as HTMLElement
      const toggle = document.querySelector('.lookbook-filters-toggle') as HTMLButtonElement
      return {
        height: panel.getBoundingClientRect().height,
        opacity: getComputedStyle(inner).opacity,
        expanded: toggle.getAttribute('aria-expanded'),
        hidden: panel.getAttribute('aria-hidden'),
        inert: panel.hasAttribute('inert'),
        overflowX: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      }
    })

    expect(opened.height).toBeGreaterThan(40)
    expect(opened.opacity).toBe('1')
    expect(opened.expanded).toBe('true')
    expect(opened.hidden).toBe('false')
    expect(opened.inert).toBe(false)
    expect(opened.overflowX).toBeLessThanOrEqual(1)

    await page.evaluate(() => {
      const panel = document.getElementById('lookbook-filter-panel') as HTMLElement
      const toggle = document.querySelector('.lookbook-filters-toggle') as HTMLButtonElement
      panel.classList.remove('is-open')
      panel.setAttribute('inert', '')
      panel.setAttribute('aria-hidden', 'true')
      toggle.classList.remove('is-open')
      toggle.setAttribute('aria-expanded', 'false')
    })

    const closing = await page.evaluate(() => {
      const panel = document.getElementById('lookbook-filter-panel') as HTMLElement
      return {
        height: panel.getBoundingClientRect().height,
        stillMounted: Boolean(panel),
      }
    })
    expect(closing.stillMounted).toBe(true)
    expect(closing.height).toBeGreaterThan(0)

    await page.waitForTimeout(240)

    const closed = await page.evaluate(() => {
      const panel = document.getElementById('lookbook-filter-panel') as HTMLElement
      const inner = document.querySelector('.lookbook-filter-panel-inner') as HTMLElement
      const drawer = document.querySelector('.nav-drawer') as HTMLElement
      return {
        height: panel.getBoundingClientRect().height,
        innerHeight: inner.getBoundingClientRect().height,
        hidden: panel.getAttribute('aria-hidden'),
        inert: panel.hasAttribute('inert'),
        drawerInert: drawer.hasAttribute('inert'),
        overflowX: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      }
    })

    expect(closed.height).toBeLessThanOrEqual(1)
    expect(closed.innerHeight).toBeLessThanOrEqual(1)
    expect(closed.hidden).toBe('true')
    expect(closed.inert).toBe(true)
    expect(closed.drawerInert).toBe(true)
    expect(closed.overflowX).toBeLessThanOrEqual(1)

    await page.evaluate(() => {
      const drawer = document.querySelector('.nav-drawer') as HTMLElement
      drawer.classList.add('is-open')
      drawer.removeAttribute('inert')
      drawer.setAttribute('aria-hidden', 'false')
    })
    await page.waitForTimeout(240)
    const drawerOpen = await page.evaluate(() => {
      const drawer = document.querySelector('.nav-drawer') as HTMLElement
      return {
        height: drawer.getBoundingClientRect().height,
        hidden: drawer.getAttribute('aria-hidden'),
        inert: drawer.hasAttribute('inert'),
        overflowX: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      }
    })
    expect(drawerOpen.height).toBeGreaterThan(40)
    expect(drawerOpen.hidden).toBe('false')
    expect(drawerOpen.inert).toBe(false)
    expect(drawerOpen.overflowX).toBeLessThanOrEqual(1)

    await page.evaluate(() => {
      const drawer = document.querySelector('.nav-drawer') as HTMLElement
      drawer.classList.remove('is-open')
      drawer.setAttribute('inert', '')
      drawer.setAttribute('aria-hidden', 'true')
    })
    await page.waitForTimeout(240)
    const drawerClosed = await page.evaluate(() => {
      const drawer = document.querySelector('.nav-drawer') as HTMLElement
      const link = drawer.querySelector('a') as HTMLAnchorElement
      link.focus()
      return {
        height: drawer.getBoundingClientRect().height,
        hidden: drawer.getAttribute('aria-hidden'),
        inert: drawer.hasAttribute('inert'),
        linkFocused: document.activeElement === link,
        overflowX: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      }
    })
    expect(drawerClosed.height).toBeLessThanOrEqual(1)
    expect(drawerClosed.hidden).toBe('true')
    expect(drawerClosed.inert).toBe(true)
    expect(drawerClosed.linkFocused).toBe(false)
    expect(drawerClosed.overflowX).toBeLessThanOrEqual(1)
    await page.close()
  }, 60000)
})
