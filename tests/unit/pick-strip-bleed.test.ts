import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const HOME_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/(home)/page.tsx'), 'utf8')
const FAVORITES = readFileSync(path.join(ROOT, 'src/components/FavoritedSetsStrip.tsx'), 'utf8')
const PICK_STRIP = readFileSync(path.join(ROOT, 'src/components/PickStrip.tsx'), 'utf8')
const MY_NAILS = readFileSync(path.join(ROOT, 'src/app/(frontend)/my-nails/page.tsx'), 'utf8')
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
    const compact = prefix === 'favorites' ? ' card-compact' : ''
    return `<article class="card${compact}" data-card="${prefix}-${n}"><div class="card-media"><a class="photo-open" href="#"><span class="card-photo" data-photo="${prefix}-${n}"></span></a></div><div class="card-body"><h3>${prefix} ${n}</h3></div></article>`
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
              <h2 id="spotlight-heading">Seasonal and holiday spotlight</h2>
            </div>
            <div class="pick-strip" id="spotlight-rail">${railCards('spotlight')}</div>
          </section>
          <section class="section">
            <div class="section-head">
              <h2 id="picks-heading">Leisel's picks</h2>
            </div>
            <div class="pick-strip" id="picks-rail">${railCards('picks')}</div>
          </section>
          <section class="section">
            <div class="section-head">
              <h2 id="favorites-heading">Favorited sets</h2>
            </div>
            <div class="pick-strip pick-strip-compact" id="favorites-rail">${railCards('favorites')}</div>
          </section>
        </main>
      </div>
    </div>
  </body>
</html>`
}

describe('homepage pick-strip full bleed', () => {
  it('extends mobile rails to the viewport with matching gutter padding and free momentum scroll', () => {
    expect(HOME_PAGE.match(/<PickStrip>/g)?.length).toBe(3)
    expect(PICK_STRIP).toContain("size === 'compact' ? 'pick-strip pick-strip-compact' : 'pick-strip'")
    expect(FAVORITES).toContain("from './PickStrip'")
    expect(FAVORITES).toContain("from './SetCard'")
    expect(FAVORITES).toContain('<PickStrip size="compact">')
    expect(FAVORITES).toContain('<SetCard')
    expect(FAVORITES).toContain('size="compact"')
    expect(HOME_PAGE).not.toContain('size="compact"')
    expect(HOME_PAGE).not.toContain('pick-strip-compact')
    expect(HOME_PAGE).not.toContain('card-compact')
    expect(FAVORITES).toContain('href={`/lookbook/${set.id}`}')
    expect(FAVORITES).toContain('sharePath={`/sets/${set.id}`}')
    expect(FAVORITES).toContain('eager={index < 2}')
    expect(FAVORITES).toContain('if (!favorites.length) return null')
    expect(FAVORITES).not.toContain('favorited-sets-strip')
    expect(FAVORITES).not.toContain('favorited-set-card')
    expect(FAVORITES).not.toContain('favorited-set-photo')
    expect(MY_NAILS).toContain('<FavoritedSetsStrip')
    expect(MY_NAILS).toContain('heading={<SectionHeading title="Favorited sets" />}')
    expect(MY_NAILS).toContain("import '@/components/section-head.css'")
    expect(GLOBALS).not.toContain('scroll-snap-type: x mandatory;')
    expect(GLOBALS).not.toContain('scroll-snap-stop: always')
    expect(GLOBALS).toContain('-webkit-overflow-scrolling: touch;')
    expect(GLOBALS).toContain('overscroll-behavior-x: contain;')
    expect(GLOBALS).toContain('touch-action: pan-x pan-y;')
    expect(GLOBALS).toContain('@media (max-width: 639px) {\n  .pick-strip {')
    expect(GLOBALS).not.toContain('.favorited-sets-strip')
    expect(GLOBALS).not.toContain('.favorited-set-card')
    expect(GLOBALS).not.toContain('.favorited-set-photo')
    expect(GLOBALS).toContain('width: calc(100% + (var(--gutter) * 2));')
    expect(GLOBALS).toContain('margin-inline: calc(var(--gutter) * -1);')
    expect(GLOBALS).toContain('padding-inline: var(--gutter);')
    expect(GLOBALS).toContain('scroll-padding-inline-start: var(--gutter);')
    expect(GLOBALS).toContain('scroll-padding-inline-end: var(--gutter);')
    expect(GLOBALS).toContain('border-radius: var(--radius) var(--radius) 0 0;')
    expect(GLOBALS).toContain('.pick-strip-compact {\n  gap: 12px;\n  grid-auto-columns: 203px;\n}')
    expect(GLOBALS).toContain('.card.card-compact {\n  border-radius: 17px;\n}')
    expect(GLOBALS).toContain('.pick-strip {\n  grid-auto-flow: column;\n  grid-auto-columns: minmax(220px, 260px);')
    expect(GLOBALS.includes('\u2014')).toBe(false)
    expect(HOME_PAGE.includes('\u2014')).toBe(false)
    expect(FAVORITES.includes('\u2014')).toBe(false)
    expect(PICK_STRIP.includes('\u2014')).toBe(false)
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
          firstWidth: firstBox.width,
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
        rails: [
          measure('spotlight-rail', 'spotlight-heading'),
          measure('picks-rail', 'picks-heading'),
          measure('favorites-rail', 'favorites-heading'),
        ],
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
      if (rail.railId === 'favorites-rail') {
        expect(rail.firstWidth, 'compact favorites card is about 78 percent of the default 260px strip card').toBeCloseTo(203, 0)
        expect(rail.scrollWidth, `${rail.railId} still overflows for a peeking card`).toBeGreaterThan(rail.clientWidth)
      } else {
        expect(rail.secondRight, `${rail.railId} peeking card reaches the screen edge`).toBeGreaterThan(389)
        expect(rail.firstWidth, `${rail.railId} default card width`).toBeGreaterThanOrEqual(219)
      }
      expect(rail.scrollWidth, `${rail.railId} is horizontally scrollable`).toBeGreaterThan(rail.clientWidth)
      expect(rail.lastRight, `${rail.railId} last card trailing pad`).toBeCloseTo(390 - rail.gutter, 0)
      expect(rail.scrolledRailRight, `${rail.railId} stays full width after swipe`).toBeCloseTo(390, 0)
      expect(rail.snapType, `${rail.railId} snap type`).not.toContain('mandatory')
      expect(rail.snapPaddingStart, `${rail.railId} snap padding start`).toBe(`${rail.gutter}px`)
      expect(rail.snapPaddingEnd, `${rail.railId} snap padding end`).toBe(`${rail.gutter}px`)
      expect(rail.firstSnapAlign, `${rail.railId} first card snap`).toBe('none')
      expect(rail.midSnapAlign, `${rail.railId} mid card snap`).toBe('none')
      expect(rail.lastSnapAlign, `${rail.railId} last card snap`).toBe('none')
    }

    await page.close()
  })

  it('rounds every card photo on the first card and later cards', async () => {
    const page = await browser.newPage({ viewport: VIEWPORT })
    await page.setContent(railHtml(), { waitUntil: 'load' })

    const report = await page.evaluate(() => {
      const radius = getComputedStyle(document.documentElement).getPropertyValue('--radius').trim()
      return ['spotlight-rail', 'picks-rail', 'favorites-rail'].map((railId) => {
        const rail = document.getElementById(railId)
        if (!rail) throw new Error(`Missing ${railId}`)
        const cards = [...rail.querySelectorAll<HTMLElement>('[data-card]')]
        return {
          railId,
          radius,
          cards: cards.map((card) => {
            const photo = card.querySelector<HTMLElement>('.photo-open')
            const media = card.querySelector<HTMLElement>('.card-photo')
            if (!photo || !media) throw new Error(`Missing photo on ${railId}`)
            const photoStyle = getComputedStyle(photo)
            const mediaStyle = getComputedStyle(media)
            const cardStyle = getComputedStyle(card)
            return {
              cardRadius: cardStyle.borderRadius,
              cardOverflow: cardStyle.overflow,
              photoTopLeft: photoStyle.borderTopLeftRadius,
              photoTopRight: photoStyle.borderTopRightRadius,
              mediaTopLeft: mediaStyle.borderTopLeftRadius,
              mediaTopRight: mediaStyle.borderTopRightRadius,
            }
          }),
        }
      })
    })

    for (const rail of report) {
      const expectedRadius = rail.railId === 'favorites-rail' ? '17px' : rail.radius
      expect(rail.cards.length, `${rail.railId} card count`).toBe(4)
      for (const [index, card] of rail.cards.entries()) {
        expect(card.cardOverflow, `${rail.railId} card ${index + 1} overflow`).toBe('hidden')
        expect(card.cardRadius, `${rail.railId} card ${index + 1} radius`).toBe(expectedRadius)
        expect(card.photoTopLeft, `${rail.railId} card ${index + 1} photo top left`).toBe(expectedRadius)
        expect(card.photoTopRight, `${rail.railId} card ${index + 1} photo top right`).toBe(expectedRadius)
        expect(card.mediaTopLeft, `${rail.railId} card ${index + 1} media top left`).toBe(expectedRadius)
        expect(card.mediaTopRight, `${rail.railId} card ${index + 1} media top right`).toBe(expectedRadius)
      }
    }

    await page.close()
  })

  it('lets a mid-rail flick rest freely and keeps the last card inside the right gutter', async () => {
    const page = await browser.newPage({ viewport: VIEWPORT })
    await page.setContent(railHtml(), { waitUntil: 'load' })

    const rails = [
      { railId: 'spotlight-rail', headingId: 'spotlight-heading', midCard: 'spotlight-2' },
      { railId: 'picks-rail', headingId: 'picks-heading', midCard: 'picks-3' },
      { railId: 'favorites-rail', headingId: 'favorites-heading', midCard: 'favorites-2' },
    ] as const

    for (const rail of rails) {
      const requested = await page.evaluate(({ railId, midCard }) => {
        const strip = document.getElementById(railId)
        const card = strip?.querySelector<HTMLElement>(`[data-card="${midCard}"]`)
        if (!strip || !card) throw new Error(`Missing ${railId} or ${midCard}`)
        const gutter = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gutter'))
        const next = card.offsetLeft - gutter + 36
        strip.scrollLeft = next
        return next
      }, rail)
      await page.waitForTimeout(250)

      const mid = await page.evaluate(({ railId }) => {
        const strip = document.getElementById(railId)
        if (!strip) throw new Error(`Missing ${railId}`)
        return {
          scrollLeft: strip.scrollLeft,
          documentScrollWidth: document.documentElement.scrollWidth,
        }
      }, rail)

      expect(mid.documentScrollWidth).toBe(390)
      expect(mid.scrollLeft, `${rail.railId} keeps a free mid-rail rest`).toBeCloseTo(requested, 0)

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
      expect(end.lastRight, `${rail.railId} last card stays inside the right gutter`).toBeCloseTo(390 - end.gutter, 0)
    }

    await page.close()
  })
})
