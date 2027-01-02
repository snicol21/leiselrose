import { mkdirSync } from 'node:fs'
import path from 'node:path'
import {
  VERIFY_BASE_URL,
  fail,
  launchWebkit,
  newPhoneContext,
} from './verify-lib'

const ARTIFACT_DIR = process.env.VERIFY_MOTION_ARTIFACT_DIR || '/opt/cursor/artifacts/motion'

async function tapPhoto(page: import('@playwright/test').Page, index = 0) {
  await page.locator('.lookbook-grid a.photo-open').nth(index).evaluate((node) => {
    const rect = (node as HTMLElement).getBoundingClientRect()
    node.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        view: window,
        detail: 1,
        button: 0,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      }),
    )
  })
}

async function waitForLookbook(page: import('@playwright/test').Page) {
  await page.goto(`${VERIFY_BASE_URL}/lookbook`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Finished sets' }).waitFor()
  await page.locator('.lookbook-grid a.photo-open').first().waitFor()
}

async function swipe(page: import('@playwright/test').Page, fromX: number, toX: number, y: number) {
  await page.evaluate(
    ({ fromX: startX, toX: endX, y: clientY }) => {
      const target = document.elementFromPoint(startX, clientY) || document.body
      target.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: startX,
          clientY,
          pointerId: 1,
          pointerType: 'touch',
        }),
      )
      target.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          clientX: endX,
          clientY,
          pointerId: 1,
          pointerType: 'touch',
        }),
      )
      target.dispatchEvent(
        new PointerEvent('pointerup', {
          bubbles: true,
          cancelable: true,
          clientX: endX,
          clientY,
          pointerId: 1,
          pointerType: 'touch',
        }),
      )
    },
    { fromX, toX, y },
  )
}

async function main() {
  mkdirSync(ARTIFACT_DIR, { recursive: true })
  const browser = await launchWebkit()
  const context = await newPhoneContext(browser)
  const page = await context.newPage()
  const started = Date.now()

  try {
    await waitForLookbook(page)
    await page.evaluate(() => {
      const max = Math.max(
        0,
        Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight,
      )
      window.scrollTo(0, Math.min(max, 520))
    })
    const restoredFrom = await page.evaluate(() => window.scrollY)
    const card = page.locator('.lookbook-grid a.photo-open').first()
    const href = await card.getAttribute('href')
    if (!href) fail('Lookbook card href missing.')
    await page.evaluate(() => {
      document.documentElement.dataset.coverTransition = ''
    })
    await tapPhoto(page)
    const ran = await page
      .waitForFunction(() => document.documentElement.dataset.coverTransition === 'running', null, {
        timeout: 1200,
      })
      .then(() => 'running')
      .catch(() => '')
    const canTransition = await page.evaluate(() => typeof document.startViewTransition === 'function')
    if (canTransition && ran !== 'running') {
      fail('Shared cover transition did not run.')
    }
    await page.waitForURL(/\/lookbook\/[^/?#]+/)
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'feature-1-set-page-390.png') })
    await page.goBack()
    await page.getByRole('heading', { name: 'Finished sets' }).waitFor()
    await page.waitForTimeout(200)
    const restored = await page.evaluate(() => window.scrollY)
    if (Math.abs(restored - restoredFrom) > 8) {
      fail(`Back restored scroll ${restored}, expected ${restoredFrom}`)
    }

    await page.goto(`${VERIFY_BASE_URL}/lookbook?shape=Almond`, { waitUntil: 'domcontentloaded' })
    await page.locator('.lookbook-grid a.photo-open').first().waitFor()
    const almondHrefs = await page.locator('.lookbook-grid a.photo-open').evaluateAll((nodes) =>
      nodes.map((node) => (node as HTMLAnchorElement).getAttribute('href') || ''),
    )
    if (almondHrefs.length < 2) fail('Need two almond sets to prove filtered swipe order.')
    const first = almondHrefs[0]
    const second = almondHrefs[1]
    if (!first || !second) fail('Need two almond sets to prove filtered swipe order.')
    if (!first.includes('shape=Almond') || !second.includes('shape=Almond')) {
      fail(`Filtered card hrefs lost query: ${first} ${second}`)
    }
    await tapPhoto(page)
    await page.waitForTimeout(360)
    await page.waitForURL(new RegExp(first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    await page.waitForFunction(() => document.documentElement.dataset.coverTransition !== 'running')
    await swipe(page, 300, 80, 420)
    await page.waitForURL(new RegExp(second.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'feature-2-swipe-neighbor-390.png') })

    await waitForLookbook(page)
    const heart = page.locator('.lookbook-grid .heart-toggle').first()
    const before = await heart.getAttribute('aria-pressed')
    await tapPhoto(page)
    await page.waitForTimeout(40)
    await tapPhoto(page)
    await page.waitForTimeout(500)
    if (!page.url().includes('/lookbook') || /\/lookbook\/[^/?#]+/.test(new URL(page.url()).pathname)) {
      fail(`Double tap navigated to ${page.url()}`)
    }
    const afterDouble = await heart.getAttribute('aria-pressed')
    if (before !== 'true' && afterDouble !== 'true') fail('Double tap did not favorite the set.')
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'feature-3-double-tap-favorite-390.png') })
    if (before !== 'true' && afterDouble === 'true') {
      await heart.click()
      await page.waitForTimeout(300)
    }

    await waitForLookbook(page)
    const singleHeart = page.locator('.lookbook-grid .heart-toggle').nth(1)
    const singleBefore = await singleHeart.getAttribute('aria-pressed')
    await tapPhoto(page, 1)
    await page.waitForTimeout(360)
    await page.waitForURL(/\/lookbook\/[^/?#]+/)
    await page.goBack()
    await page.getByRole('heading', { name: 'Finished sets' }).waitFor()
    const singleAfter = await page.locator('.lookbook-grid .heart-toggle').nth(1).getAttribute('aria-pressed')
    if (singleAfter !== singleBefore) fail('Single tap changed the favorite state.')

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await waitForLookbook(page)
    await tapPhoto(page)
    await page.waitForTimeout(360)
    await page.waitForURL(/\/lookbook\/[^/?#]+/)
    const reduced = await page.evaluate(() => {
      const running = document.documentElement.dataset.coverTransition === 'running'
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches && !running
    })
    if (!reduced) fail('Reduced motion did not disable the shared cover animation.')

    if (Date.now() - started > 110_000) fail('Motion verify exceeded the two minute budget.')
    console.log('verify:motion passed')
  } finally {
    await context.close()
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
