import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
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

function cardHtml() {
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
          <div class="timeline">
            <article class="timeline-card" id="single">
              <div class="photo-single card-media">
                <button class="photo-open" type="button" aria-label="View photo 1">
                  <div class="card-photo"></div>
                </button>
              </div>
              <h2>Monster Mash Manicure</h2>
              <p class="meta">Oct 31, 2026 · Coffin · Long · Nail Art</p>
              <div class="chip-row client-set-actions">
                <button class="btn btn-primary" type="button">Share</button>
                <a class="btn btn-ghost" href="/receipt/demo">Open receipt</a>
              </div>
            </article>
            <article class="timeline-card" id="thumbs">
              <div class="history-thumbs card-media">
                <button class="photo-open history-thumb-open" type="button" aria-label="View photo 1">
                  <div class="history-thumb"></div>
                </button>
                <button class="photo-open history-thumb-open" type="button" aria-label="View photo 2">
                  <div class="history-thumb"></div>
                </button>
              </div>
              <h3>Studio history set</h3>
              <p class="meta">Oct 31, 2026 · Coffin · Long · Nail Art</p>
            </article>
            <article class="timeline-card" id="empty">
              <div class="card-media photo-single">
                <div class="card-photo"></div>
              </div>
              <h2>No photo set</h2>
              <p class="meta">Oct 31, 2026 · Coffin · Long · Nail Art</p>
            </article>
          </div>
        </main>
      </div>
    </div>
  </body>
</html>`
}

describe('client set card photo spacing', () => {
  let browser: Browser

  beforeAll(async () => {
    browser = await launchBrowser()
  }, 60000)

  afterAll(async () => {
    await browser?.close()
  })

  it('keeps a visible gap between the set photo and title at 390x844', async () => {
    const page = await browser.newPage({ viewport: VIEWPORT })
    await page.setContent(cardHtml(), { waitUntil: 'load' })

    const report = await page.evaluate(() => {
      const measure = (id: string) => {
        const card = document.getElementById(id)
        if (!card) throw new Error(`Missing card ${id}`)
        const photo = card.querySelector('.card-photo, .history-thumb')
        const title = card.querySelector('h2, h3')
        if (!photo || !title) throw new Error(`Missing photo or title on ${id}`)
        const photoRect = photo.getBoundingClientRect()
        const titleRect = title.getBoundingClientRect()
        const cardRect = card.getBoundingClientRect()
        return {
          id,
          gap: titleRect.top - photoRect.bottom,
          titleClipped: titleRect.bottom > cardRect.bottom + 0.5 || titleRect.right > cardRect.right + 0.5,
          cardOverflow: card.scrollWidth - card.clientWidth,
          pageOverflow:
            Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
        }
      }
      return ['single', 'thumbs', 'empty'].map(measure)
    })

    for (const card of report) {
      expect(card.gap, `${card.id} photo-to-title gap`).toBeGreaterThanOrEqual(12)
      expect(card.gap, `${card.id} photo-to-title gap`).toBeLessThanOrEqual(16)
      expect(card.titleClipped, `${card.id} title clipped`).toBe(false)
      expect(card.cardOverflow, `${card.id} card overflow`).toBeLessThanOrEqual(0)
      expect(card.pageOverflow, `${card.id} page overflow`).toBeLessThanOrEqual(0)
    }

    await page.close()
  })
})
