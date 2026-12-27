import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const HOME_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/page.tsx'), 'utf8')
const VIEWPORT = { width: 390, height: 844 } as const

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

function railCards(prefix: string) {
  return Array.from({ length: 4 }, (_, index) => {
    const n = index + 1
    return `<article class="card" data-card="${prefix}-${n}"><div class="card-body"><h3>${prefix} ${n}</h3></div></article>`
  }).join('')
}

function railHtml() {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>${GLOBALS}</style>
  </head>
  <body>
    <div class="site-shell">
      <div class="site-scroll">
        <main class="site-main wrap">
          <section class="section">
            <div class="section-head">
              <h2 id="spotlight-heading">Seasonal & Holiday Spotlight</h2>
            </div>
            <div class="pick-strip" id="spotlight-rail">${railCards('spotlight')}</div>
          </section>
          <section class="section">
            <div class="section-head">
              <h2 id="picks-heading">Leisel's Picks</h2>
            </div>
            <div class="pick-strip" id="picks-rail">${railCards('picks')}</div>
          </section>
        </main>
      </div>
    </div>
  </body>
</html>`
}

describe('homepage pick-strip full bleed', () => {
  it('extends mobile rails to the viewport with matching gutter padding and snap', () => {
    expect(HOME_PAGE.match(/className="pick-strip"/g)?.length).toBe(2)
    expect(GLOBALS).toContain('scroll-snap-type: x mandatory;')
    expect(GLOBALS).toContain('.pick-strip > * { scroll-snap-align: start; }')
    expect(GLOBALS).toContain('@media (max-width: 639px) {\n  .pick-strip {')
    expect(GLOBALS).toContain('width: calc(100% + (var(--gutter) * 2));')
    expect(GLOBALS).toContain('margin-inline: calc(var(--gutter) * -1);')
    expect(GLOBALS).toContain('padding-inline: var(--gutter);')
    expect(GLOBALS).toContain('scroll-padding-inline-start: var(--gutter);')
    expect(GLOBALS).toContain('scroll-padding-inline-end: var(--gutter);')
    expect(GLOBALS).toContain('.pick-strip > :last-child { scroll-snap-align: end; }')
    expect(GLOBALS.includes('\u2014')).toBe(false)
    expect(HOME_PAGE.includes('\u2014')).toBe(false)
  })
})

describe('homepage pick-strip mobile layout', () => {
  let browser: Browser

  beforeAll(async () => {
    browser = await launchBrowser()
  }, 60000)

  afterAll(async () => {
    await browser?.close()
  })

  it('bleeds rails to both screen edges at 390x844 without page overflow', async () => {
    const page = await browser.newPage({ viewport: VIEWPORT })
    await page.setContent(railHtml(), { waitUntil: 'load' })

    const report = await page.evaluate(() => {
      const gutter = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gutter'))
      const measure = (railId: string, headingId: string) => {
        const rail = document.getElementById(railId)
        const heading = document.getElementById(headingId)
        if (!rail || !heading) throw new Error(`Missing ${railId} or ${headingId}`)
        const cards = [...rail.querySelectorAll<HTMLElement>('[data-card]')]
        const first = cards[0]
        const second = cards[1]
        const last = cards[cards.length - 1]
        if (!first || !second || !last) throw new Error(`Missing cards on ${railId}`)

        const railBox = rail.getBoundingClientRect()
        const headingBox = heading.getBoundingClientRect()
        const firstBox = first.getBoundingClientRect()
        const secondBox = second.getBoundingClientRect()
        const railStyle = getComputedStyle(rail)

        rail.scrollLeft = rail.scrollWidth
        const lastBox = last.getBoundingClientRect()
        const scrolledRailBox = rail.getBoundingClientRect()
        rail.scrollLeft = 0

        return {
          railId,
          gutter,
          railLeft: railBox.left,
          railRight: railBox.right,
          railWidth: railBox.width,
          headingLeft: headingBox.left,
          firstLeft: firstBox.left,
          secondRight: secondBox.right,
          lastRight: lastBox.right,
          scrolledRailRight: scrolledRailBox.right,
          scrollWidth: rail.scrollWidth,
          clientWidth: rail.clientWidth,
          snapType: railStyle.scrollSnapType,
          snapPaddingStart: railStyle.scrollPaddingInlineStart,
          snapPaddingEnd: railStyle.scrollPaddingInlineEnd,
          firstSnapAlign: getComputedStyle(first).scrollSnapAlign,
          midSnapAlign: getComputedStyle(second).scrollSnapAlign,
          lastSnapAlign: getComputedStyle(last).scrollSnapAlign,
        }
      }

      return {
        viewportWidth: window.innerWidth,
        documentScrollWidth: document.documentElement.scrollWidth,
        rails: [measure('spotlight-rail', 'spotlight-heading'), measure('picks-rail', 'picks-heading')],
      }
    })

    expect(report.viewportWidth).toBe(390)
    expect(report.documentScrollWidth).toBe(390)

    for (const rail of report.rails) {
      expect(rail.railLeft, `${rail.railId} left`).toBeCloseTo(0, 0)
      expect(rail.railRight, `${rail.railId} right`).toBeCloseTo(390, 0)
      expect(rail.railWidth, `${rail.railId} width`).toBeCloseTo(390, 0)
      expect(rail.firstLeft, `${rail.railId} card 1 aligns with heading`).toBeCloseTo(rail.headingLeft, 0)
      expect(rail.headingLeft, `${rail.railId} heading inset`).toBeCloseTo(rail.gutter, 0)
      expect(rail.secondRight, `${rail.railId} peeking card reaches the screen edge`).toBeGreaterThan(389)
      expect(rail.scrollWidth, `${rail.railId} is horizontally scrollable`).toBeGreaterThan(rail.clientWidth)
      expect(rail.lastRight, `${rail.railId} last card trailing pad`).toBeCloseTo(390 - rail.gutter, 0)
      expect(rail.scrolledRailRight, `${rail.railId} stays full width after swipe`).toBeCloseTo(390, 0)
      expect(rail.snapType, `${rail.railId} snap type`).toContain('mandatory')
      expect(rail.snapPaddingStart, `${rail.railId} snap padding start`).toBe(`${rail.gutter}px`)
      expect(rail.snapPaddingEnd, `${rail.railId} snap padding end`).toBe(`${rail.gutter}px`)
      expect(rail.firstSnapAlign, `${rail.railId} first card snap`).toBe('start')
      expect(rail.midSnapAlign, `${rail.railId} mid card snap`).toBe('start')
      expect(rail.lastSnapAlign, `${rail.railId} last card snap`).toBe('end')
    }

    await page.close()
  })

  it('snaps mid-rail cards to the heading and the last card to the right gutter', async () => {
    const page = await browser.newPage({ viewport: VIEWPORT })
    await page.setContent(railHtml(), { waitUntil: 'load' })

    const rails = [
      { railId: 'spotlight-rail', headingId: 'spotlight-heading', midCard: 'spotlight-2' },
      { railId: 'picks-rail', headingId: 'picks-heading', midCard: 'picks-3' },
    ] as const

    for (const rail of rails) {
      await page.evaluate(({ railId, midCard }) => {
        const strip = document.getElementById(railId)
        const card = strip?.querySelector<HTMLElement>(`[data-card="${midCard}"]`)
        if (!strip || !card) throw new Error(`Missing ${railId} or ${midCard}`)
        const gutter = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gutter'))
        strip.scrollLeft = card.offsetLeft - gutter + 36
      }, rail)
      await page.waitForTimeout(250)

      const mid = await page.evaluate(({ railId, headingId, midCard }) => {
        const strip = document.getElementById(railId)
        const heading = document.getElementById(headingId)
        const card = strip?.querySelector(`[data-card="${midCard}"]`)
        if (!strip || !heading || !card) throw new Error(`Missing snap targets on ${railId}`)
        return {
          headingLeft: heading.getBoundingClientRect().left,
          cardLeft: card.getBoundingClientRect().left,
          documentScrollWidth: document.documentElement.scrollWidth,
        }
      }, rail)

      expect(mid.documentScrollWidth).toBe(390)
      expect(mid.cardLeft, `${rail.railId} mid card snaps to heading`).toBeCloseTo(mid.headingLeft, 0)

      await page.evaluate((railId) => {
        const strip = document.getElementById(railId)
        if (!strip) throw new Error(`Missing ${railId}`)
        strip.scrollLeft = strip.scrollWidth
      }, rail.railId)
      await page.waitForTimeout(250)

      const end = await page.evaluate((railId) => {
        const strip = document.getElementById(railId)
        const last = strip?.querySelector<HTMLElement>('[data-card]:last-child')
        if (!strip || !last) throw new Error(`Missing last card on ${railId}`)
        const gutter = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gutter'))
        return {
          gutter,
          lastRight: last.getBoundingClientRect().right,
          maxScroll: strip.scrollWidth - strip.clientWidth,
          scrollLeft: strip.scrollLeft,
          documentScrollWidth: document.documentElement.scrollWidth,
        }
      }, rail.railId)

      expect(end.documentScrollWidth).toBe(390)
      expect(end.scrollLeft, `${rail.railId} rests at max scroll`).toBeCloseTo(end.maxScroll, 0)
      expect(end.lastRight, `${rail.railId} last card snaps to right gutter`).toBeCloseTo(390 - end.gutter, 0)
    }

    await page.close()
  })
})
