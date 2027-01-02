import { mkdirSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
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

type ChromeSample = {
  headerTop: number
  headerLeft: number
  headerOpacity: number
  fabTop: number | null
  fabLeft: number | null
  fabOpacity: number | null
  transitioning: boolean
}

async function readChrome(page: import('@playwright/test').Page): Promise<ChromeSample> {
  return page.evaluate(() => {
    const header = document.querySelector('.site-header')
    const fab = document.querySelector('.back-to-top')
    if (!(header instanceof HTMLElement)) {
      throw new Error('Header missing')
    }
    const headerBox = header.getBoundingClientRect()
    const fabVisible = fab instanceof HTMLElement && fab.classList.contains('is-visible')
    const fabBox = fabVisible && fab instanceof HTMLElement ? fab.getBoundingClientRect() : null
    return {
      headerTop: headerBox.top,
      headerLeft: headerBox.left,
      headerOpacity: Number(getComputedStyle(header).opacity),
      fabTop: fabBox ? fabBox.top : null,
      fabLeft: fabBox ? fabBox.left : null,
      fabOpacity: fabVisible && fab instanceof HTMLElement ? Number(getComputedStyle(fab).opacity) : null,
      transitioning:
        (document.documentElement.dataset.coverTransition === 'running' ||
          Boolean(document.documentElement.dataset.setSwipe) ||
          document.documentElement.dataset.tabShift === '1') &&
        window.scrollY > 400,
    }
  })
}

async function clipMean(
  page: import('@playwright/test').Page,
  clip: { x: number; y: number; width: number; height: number },
) {
  if (page.isClosed()) return 0
  const buf = await page.screenshot({ clip, animations: 'allow' })
  const stats = await sharp(buf).stats()
  return stats.channels.slice(0, 3).reduce((sum, channel) => sum + channel.mean, 0) / 3
}

async function headerClipStats(page: import('@playwright/test').Page) {
  return clipMean(page, { x: 0, y: 0, width: 390, height: 72 })
}

async function fabClipStats(page: import('@playwright/test').Page, sample: ChromeSample) {
  if (sample.fabTop == null || sample.fabLeft == null) return null
  return clipMean(page, {
    x: Math.max(0, Math.round(sample.fabLeft)),
    y: Math.max(0, Math.round(sample.fabTop)),
    width: 44,
    height: 44,
  })
}

async function assertChromePinned(
  page: import('@playwright/test').Page,
  label: string,
  action: () => Promise<void>,
) {
  const baseline = await readChrome(page)
  const baselineMean = await headerClipStats(page)
  const baselineFabMean = await fabClipStats(page, baseline)
  const samples: ChromeSample[] = [baseline]
  const means: number[] = [baselineMean]
  const fabMeans: Array<number | null> = [baselineFabMean]
  let sampling = true
  const sampler = (async () => {
    while (sampling && !page.isClosed()) {
      try {
        const sample = await readChrome(page)
        samples.push(sample)
        means.push(await headerClipStats(page))
        fabMeans.push(await fabClipStats(page, sample.fabTop == null ? baseline : sample))
      } catch {
        break
      }
      await page.waitForTimeout(32)
    }
  })()
  try {
    await action()
    await page.waitForTimeout(420)
  } finally {
    sampling = false
    await sampler
  }
  for (const sample of samples) {
    if (Math.abs(sample.headerTop - baseline.headerTop) > 1 || Math.abs(sample.headerLeft - baseline.headerLeft) > 1) {
      fail(`${label} moved the header from ${baseline.headerTop},${baseline.headerLeft} to ${sample.headerTop},${sample.headerLeft}`)
    }
    if (sample.headerOpacity < 1) {
      fail(`${label} dropped header opacity to ${sample.headerOpacity}`)
    }
    if (baseline.fabTop != null && sample.transitioning) {
      if (sample.fabTop == null) {
        fail(`${label} hid the scroll-to-top button during the transition`)
      }
      if (Math.abs(sample.fabTop - baseline.fabTop) > 1 || Math.abs((sample.fabLeft ?? 0) - (baseline.fabLeft ?? 0)) > 1) {
        fail(`${label} moved the scroll-to-top button`)
      }
      if ((sample.fabOpacity ?? 0) < 1) {
        fail(`${label} dropped scroll-to-top opacity to ${sample.fabOpacity}`)
      }
    }
  }
  const transitionMeans = means.filter((_, index) => samples[index]?.transitioning)
  const minMean = Math.min(...(transitionMeans.length ? transitionMeans : means))
  if (minMean < baselineMean * 0.82) {
    fail(`${label} faded or hid the header snapshot, brightness ${minMean} vs ${baselineMean}`)
  }
  if (baselineFabMean != null) {
    const transitionFab = fabMeans.filter((value, index) => samples[index]?.transitioning && value != null) as number[]
    if (transitionFab.length && Math.min(...transitionFab) < baselineFabMean * 0.82) {
      fail(`${label} faded or hid the scroll-to-top snapshot`)
    }
  }
}

async function coverClipStats(page: import('@playwright/test').Page) {
  const box = await page.locator('[data-set-cover]').first().boundingBox()
  if (!box || box.width < 8 || box.height < 8) return null
  const buf = await page.screenshot({
    clip: {
      x: Math.max(0, box.x),
      y: Math.max(0, box.y),
      width: Math.min(box.width, 390),
      height: Math.min(box.height, 500),
    },
    animations: 'allow',
  })
  const stats = await sharp(buf).stats()
  const mean = stats.channels.slice(0, 3).reduce((sum, channel) => sum + channel.mean, 0) / 3
  const stdev = Math.max(...stats.channels.slice(0, 3).map((channel) => channel.stdev))
  return { mean, stdev }
}

async function assertBackCoverPainted(page: import('@playwright/test').Page, fabWasVisible: boolean) {
  let sampling = true
  const frames: Array<{ mean: number; stdev: number }> = []
  const fabSamples: ChromeSample[] = []
  const sampler = (async () => {
    while (sampling && !page.isClosed()) {
      try {
        const cover = await coverClipStats(page)
        if (cover) frames.push(cover)
        fabSamples.push(await readChrome(page))
      } catch {
        break
      }
      await page.waitForTimeout(32)
    }
  })()
  try {
    await page.goBack()
    await page.getByRole('heading', { name: 'Finished sets' }).waitFor()
    await page.waitForTimeout(420)
  } finally {
    sampling = false
    await sampler
  }
  if (!frames.length) fail('Back transition never showed a cover to sample.')
  for (const frame of frames) {
    if (frame.stdev < 4 && (frame.mean > 245 || frame.mean < 8)) {
      fail(`Back morph frame was a uniform ${frame.mean > 245 ? 'white' : 'black'} box`)
    }
  }
  if (fabWasVisible) {
    for (const sample of fabSamples) {
      if (sample.fabTop == null || (sample.fabOpacity ?? 0) < 1) {
        fail('Scroll-to-top button disappeared during the back transition')
      }
    }
  }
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
    let ran = ''
    await assertChromePinned(page, 'Shared cover forward', async () => {
      await tapPhoto(page)
      ran = await page
        .waitForFunction(() => document.documentElement.dataset.coverTransition === 'running', null, {
          timeout: 1200,
        })
        .then(() => 'running')
        .catch(() => '')
      await page.waitForURL(/\/lookbook\/[^/?#]+/)
    })
    const canTransition = await page.evaluate(() => typeof document.startViewTransition === 'function')
    if (canTransition && ran !== 'running') {
      fail('Shared cover transition did not run.')
    }
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'feature-1-set-page-390.png') })
    const fabWasVisible = (await readChrome(page)).fabTop != null || restoredFrom > 400
    await assertChromePinned(page, 'Shared cover back', async () => {
      await assertBackCoverPainted(page, Boolean(fabWasVisible))
    })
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
    await assertChromePinned(page, 'Set swipe', async () => {
      await swipe(page, 300, 80, 420)
      await page.waitForURL(new RegExp(second.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    })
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

    await waitForLookbook(page)
    await assertChromePinned(page, 'Tab shift', async () => {
      await page.getByRole('banner').getByRole('link', { name: 'Leisel Rose home' }).click()
      await page.waitForURL((url) => url.pathname === '/')
    })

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
