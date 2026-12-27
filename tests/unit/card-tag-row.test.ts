import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const

function pageHtml(cardWidth: string) {
  const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>${css}</style>
  </head>
  <body>
    <div class="site-shell">
      <main class="site-main wrap">
        <div class="card-grid">
          <article class="card" style="width:${cardWidth};max-width:100%">
            <div class="card-body">
              <h3>Peach Glass Almonds</h3>
              <p class="meta">Almond · Medium · Gel-X</p>
              <div class="tag-row card-tag-row">
                <span class="tag">Christmas</span>
                <span class="tag">Holiday</span>
                <span class="tag">Pastel</span>
                <span class="tag tag-more">+4</span>
              </div>
            </div>
          </article>
        </div>
        <article class="share-set">
          <div class="tag-row" id="detail-tags">
            <span class="tag">Christmas</span>
            <span class="tag">Holiday</span>
            <span class="tag">Pastel</span>
            <span class="tag">peachy</span>
            <span class="tag">sheer</span>
            <span class="tag">glossy</span>
            <span class="tag">soft</span>
          </div>
        </article>
      </main>
    </div>
  </body>
</html>`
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

describe('card tag row layout', () => {
  let browser: Browser

  beforeAll(async () => {
    browser = await launchBrowser()
  }, 60000)

  afterAll(async () => {
    await browser?.close()
  })

  it('keeps card tags on one nowrap row while detail tags can wrap', async () => {
    const failures: string[] = []

    for (const viewport of VIEWPORTS) {
      const page = await browser.newPage({ viewport })
      const cardWidth = viewport.width <= 390 ? '100%' : '320px'
      await page.setContent(pageHtml(cardWidth), { waitUntil: 'load' })
      const report = await page.evaluate(() => {
        const cardRow = document.querySelector('.card-tag-row') as HTMLElement | null
        const detailRow = document.querySelector('#detail-tags') as HTMLElement | null
        const cardTags = [...(cardRow?.querySelectorAll('.tag') || [])] as HTMLElement[]
        const detailTags = [...(detailRow?.querySelectorAll('.tag') || [])] as HTMLElement[]
        const cardTops = cardTags.map((tag) => Math.round(tag.getBoundingClientRect().top))
        const detailTops = detailTags.map((tag) => Math.round(tag.getBoundingClientRect().top))
        return {
          cardWrap: cardRow ? getComputedStyle(cardRow).flexWrap : '',
          cardHeight: cardRow?.getBoundingClientRect().height ?? 0,
          cardTops,
          uniqueCardTops: new Set(cardTops).size,
          detailWrap: detailRow ? getComputedStyle(detailRow).flexWrap : '',
          uniqueDetailTops: new Set(detailTops).size,
          overflowX:
            Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
        }
      })

      if (report.cardWrap !== 'nowrap') {
        failures.push(`${viewport.width}: card tag row wrap is ${report.cardWrap}`)
      }
      if (report.uniqueCardTops !== 1) {
        failures.push(`${viewport.width}: card tags wrapped onto ${report.uniqueCardTops} lines`)
      }
      if (report.cardHeight > 28) {
        failures.push(`${viewport.width}: card tag row height ${report.cardHeight} is taller than one line`)
      }
      if (report.detailWrap !== 'wrap') {
        failures.push(`${viewport.width}: detail tag row wrap is ${report.detailWrap}`)
      }
      if (viewport.width <= 390 && report.uniqueDetailTops < 2) {
        failures.push(`${viewport.width}: detail tags did not keep the full wrapping list`)
      }
      if (report.overflowX > 0) {
        failures.push(`${viewport.width}: page overflowed by ${report.overflowX}px`)
      }
      await page.close()
    }

    expect(failures).toEqual([])
  }, 60000)
})
