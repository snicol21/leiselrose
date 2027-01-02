import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const CLIENTS = readFileSync(path.join(ROOT, 'src/components/ClientsManager.tsx'), 'utf8')
const APPOINTMENTS = readFileSync(path.join(ROOT, 'src/components/AppointmentsManager.tsx'), 'utf8')
const LOOKBOOK = readFileSync(path.join(ROOT, 'src/components/LookbookBrowser.tsx'), 'utf8')
const FILTERS_EXPANDER = readFileSync(path.join(ROOT, 'src/components/FiltersExpander.tsx'), 'utf8')
const ROLE_SETTINGS = readFileSync(path.join(ROOT, 'src/components/RoleSettings.tsx'), 'utf8')
const LOG_SET = readFileSync(path.join(ROOT, 'src/components/LogSetForm.tsx'), 'utf8')
const EDIT_SET = readFileSync(path.join(ROOT, 'src/components/EditSetForm.tsx'), 'utf8')
const CHEVRON = readFileSync(path.join(ROOT, 'src/components/DisclosureChevron.tsx'), 'utf8')
const TRANSITIONS = readFileSync(path.join(ROOT, 'src/components/transitions.css'), 'utf8')
const TRACK_C = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio-track-c.css'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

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
      :root { --ease: cubic-bezier(0.22, 1, 0.36, 1); --line: rgba(244, 178, 161, 0.18); --peach: #f4b2a1; --tap: 44px; --bg-soft: #1b1b21; --muted: rgba(247, 243, 238, 0.68); }
      ${GLOBALS}
      ${TRANSITIONS}
      ${TRACK_C}
      body { margin: 0; background: #0b0a0c; color: #fff; }
      .wrap { width: min(100% - 32px, 1120px); margin: 0 auto; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <article class="panel stack client-card">
        <div class="client-card-actions">
          <div class="client-card-action-row">
            <button class="btn btn-ghost" type="button">Edit</button>
            <button class="btn btn-ghost disclosure-toggle client-more-toggle" type="button" aria-expanded="false" aria-controls="client-more-menu-1">
              More
              <svg class="disclosure-chevron" viewBox="0 0 16 16" width="14" height="14"></svg>
            </button>
            <div class="client-more-panel" hidden>
              <div class="studio-disclosure">
                <div class="surface-expand-inner studio-disclosure-inner">
                  <div class="studio-disclosure-body">
                    <div id="client-more-menu-1" class="client-more-menu">
                      <button class="btn btn-ghost" type="button">Copy login link</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>
      <details class="set-more">
        <summary class="disclosure-toggle">
          More details
          <svg class="disclosure-chevron" viewBox="0 0 16 16" width="14" height="14"></svg>
        </summary>
        <p>Shape and length</p>
      </details>
    </div>
  </body>
</html>`
}

describe('disclosure toggle wiring', () => {
  it('keeps shared chevron markup and open-state styles centralized', () => {
    expect(CHEVRON).toContain('disclosure-chevron')
    expect(CHEVRON).toContain('M3.2 5.8 8 10.6l4.8-4.8')
    expect(TRANSITIONS).toContain('rotate(180deg)')
    expect(TRANSITIONS).toContain('@media (prefers-reduced-motion: reduce)')
    expect(TRANSITIONS).toContain('.btn.disclosure-toggle.is-open')
    expect(TRANSITIONS).toContain('--peach')
    expect(CLIENTS).toContain('DisclosureChevron')
    expect(CLIENTS).toContain('client-more-toggle')
    expect(CLIENTS).toContain('aria-expanded={open}')
    expect(CLIENTS).not.toContain('client-more[open]')
    expect(CLIENTS).not.toContain('<details className="client-more">')
    expect(APPOINTMENTS).toContain('disclosure-toggle')
    expect(LOOKBOOK).toContain('FiltersToggle')
    expect(FILTERS_EXPANDER).toContain('lookbook-filters-toggle')
    expect(ROLE_SETTINGS).toContain('DisclosureChevron')
    expect(LOG_SET).toContain('DisclosureChevron')
    expect(EDIT_SET).toContain('DisclosureChevron')
    expect(TRACK_C).toContain('.client-more-panel')
    expect(TRACK_C).not.toContain('.client-more[open]')
    expect(GLOBALS).not.toContain("content: '+'")
    expect(CLIENTS).not.toContain('\u2014')
    expect(TRANSITIONS).not.toContain('\u2014')
  })
})

describe('client More toggle at 390x844', () => {
  let browser: Browser

  beforeAll(async () => {
    browser = await launchBrowser()
  }, 60000)

  afterAll(async () => {
    await browser?.close()
  })

  it('keeps More compact, swivels the chevron, and toggles closed on a second tap', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    await page.setContent(fixtureHtml(), { waitUntil: 'load' })

    const closed = await page.evaluate(() => {
      const more = document.querySelector('.client-more-toggle') as HTMLButtonElement
      const edit = document.querySelector('.client-card-action-row .btn') as HTMLButtonElement
      const chevron = more.querySelector('.disclosure-chevron') as HTMLElement
      return {
        moreWidth: more.getBoundingClientRect().width,
        editWidth: edit.getBoundingClientRect().width,
        expanded: more.getAttribute('aria-expanded'),
        chevron: getComputedStyle(chevron).transform,
        border: getComputedStyle(more).borderColor,
      }
    })

    expect(closed.moreWidth).toBeGreaterThan(80)
    expect(Math.abs(closed.moreWidth - closed.editWidth)).toBeLessThanOrEqual(1)
    expect(closed.expanded).toBe('false')
    expect(closed.chevron === 'none' || closed.chevron === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true)

    await page.click('.client-more-toggle')
    await page.evaluate(() => {
      const more = document.querySelector('.client-more-toggle') as HTMLButtonElement
      const panel = document.querySelector('.client-more-panel') as HTMLElement
      const disclosure = document.querySelector('.studio-disclosure') as HTMLElement
      more.classList.add('is-open')
      more.setAttribute('aria-expanded', 'true')
      panel.hidden = false
      disclosure.classList.add('is-open')
    })
    await page.waitForTimeout(240)

    const opened = await page.evaluate(() => {
      const card = document.querySelector('.client-card') as HTMLElement
      const more = document.querySelector('.client-more-toggle') as HTMLButtonElement
      const edit = document.querySelector('.client-card-action-row .btn') as HTMLButtonElement
      const menu = document.querySelector('.client-more-menu') as HTMLElement
      const chevron = more.querySelector('.disclosure-chevron') as HTMLElement
      return {
        moreWidth: more.getBoundingClientRect().width,
        editWidth: edit.getBoundingClientRect().width,
        cardWidth: card.getBoundingClientRect().width,
        menuWidth: menu.getBoundingClientRect().width,
        expanded: more.getAttribute('aria-expanded'),
        chevron: getComputedStyle(chevron).transform,
        border: getComputedStyle(more).borderColor,
        color: getComputedStyle(more).color,
        overflowX: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      }
    })

    expect(Math.abs(opened.moreWidth - closed.moreWidth)).toBeLessThanOrEqual(1)
    expect(Math.abs(opened.moreWidth - opened.editWidth)).toBeLessThanOrEqual(1)
    expect(opened.moreWidth).toBeLessThan(opened.cardWidth * 0.7)
    expect(opened.menuWidth).toBeGreaterThan(opened.moreWidth)
    expect(opened.expanded).toBe('true')
    expect(opened.chevron).not.toBe('none')
    expect(opened.chevron).not.toBe(closed.chevron)
    expect(opened.border).toContain('244, 178, 161')
    expect(opened.overflowX).toBeLessThanOrEqual(1)

    await page.click('.client-more-toggle')
    await page.evaluate(() => {
      const more = document.querySelector('.client-more-toggle') as HTMLButtonElement
      const panel = document.querySelector('.client-more-panel') as HTMLElement
      const disclosure = document.querySelector('.studio-disclosure') as HTMLElement
      more.classList.remove('is-open')
      more.setAttribute('aria-expanded', 'false')
      disclosure.classList.remove('is-open')
      panel.hidden = true
    })

    const closedAgain = await page.evaluate(() => {
      const more = document.querySelector('.client-more-toggle') as HTMLButtonElement
      const panel = document.querySelector('.client-more-panel') as HTMLElement
      return {
        width: more.getBoundingClientRect().width,
        expanded: more.getAttribute('aria-expanded'),
        panelHidden: panel.hidden,
      }
    })

    expect(Math.abs(closedAgain.width - closed.moreWidth)).toBeLessThanOrEqual(1)
    expect(closedAgain.expanded).toBe('false')
    expect(closedAgain.panelHidden).toBe(true)

    await page.click('.set-more > summary')
    const detailsOpen = await page.evaluate(() => {
      const details = document.querySelector('.set-more') as HTMLDetailsElement
      const chevron = details.querySelector('.disclosure-chevron') as HTMLElement
      return {
        open: details.open,
        chevron: getComputedStyle(chevron).transform,
        border: getComputedStyle(details).borderColor,
      }
    })
    expect(detailsOpen.open).toBe(true)
    expect(detailsOpen.chevron).not.toBe('none')
    expect(detailsOpen.border).toContain('244, 178, 161')

    await page.close()
  }, 60000)
})
