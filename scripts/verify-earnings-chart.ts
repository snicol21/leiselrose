import 'dotenv/config'
import path from 'node:path'
import {
  applyVerifyEnv,
  ensureDir,
  fail,
  launchWebkit,
  readTestLoginToken,
  resolveVerifyBase,
  screenshotPage,
  stopProcess,
  waitForPaintedPage,
} from './verify-lib'

const PORT = process.env.EARNINGS_CHART_PORT || '3016'
const ARTIFACT_DIR = process.env.VERIFY_ARTIFACT_DIR
  ? process.env.VERIFY_ARTIFACT_DIR
  : '/opt/cursor/artifacts'

async function waitForEarnings(page: import('@playwright/test').Page) {
  await waitForPaintedPage(page)
  await page.locator('.page-enter h1').waitFor({ timeout: 15_000 })
  await page.locator('[data-earnings-layout]').waitFor({ timeout: 15_000 })
}

async function captureSkeleton(
  page: import('@playwright/test').Page,
  base: string,
  href: string,
  expected: 'chip' | 'bars',
) {
  await page.goto(`${base}/studio`, { waitUntil: 'domcontentloaded' })
  await waitForPaintedPage(page)
  await page.waitForFunction(() => {
    const anchor = document.querySelector('a[data-nav-link]')
    if (!anchor) return false
    return Object.keys(anchor).some((key) => key.startsWith('__reactFiber') || key.startsWith('__reactProps'))
  })
  await page.route('**/studio/earnings**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 900))
    await route.continue()
  })
  await page.getByRole('button', { name: 'More' }).click()
  await page.locator('a[href="/studio/earnings"]').first().evaluate((node, nextHref) => {
    if (!(node instanceof HTMLAnchorElement)) return
    node.setAttribute('href', nextHref)
    node.click()
  }, href)
  await page.locator('.route-pending-skeleton').waitFor({ timeout: 8_000 })
  const skeletonLayout = await page.locator('[data-earnings-skeleton]').getAttribute('data-earnings-skeleton')
  if (skeletonLayout !== expected) {
    fail(`Earnings skeleton showed ${skeletonLayout || 'none'}, expected ${expected}.`)
  }
  if (expected === 'chip') {
    if ((await page.locator('.route-pending-skeleton [data-earnings-chip]').count()) === 0) {
      fail('Chip skeleton was missing the comparison chip.')
    }
    if ((await page.locator('.route-pending-skeleton [data-earnings-chart]').count()) !== 0) {
      fail('Chip skeleton still showed the month chart.')
    }
  } else {
    if ((await page.locator('.route-pending-skeleton [data-earnings-chart="bars"]').count()) === 0) {
      fail('Bars skeleton was missing the slim month chart.')
    }
    const barWidth = await page.locator('.route-pending-skeleton [class*="chartBar"]').first().evaluate((node) => {
      return node.getBoundingClientRect().width
    })
    if (Math.abs(barWidth - 24) > 2) fail(`Bars skeleton bar width was ${barWidth}px, expected about 24px.`)
  }
  await page.locator('.route-pending-skeleton').waitFor({ state: 'detached', timeout: 15_000 })
  await page.unroute('**/studio/earnings**')
  await waitForEarnings(page)
}

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  const { base, server } = await resolveVerifyBase(env, PORT, 'pnpm build failed before the earnings chart check.')
  const artifacts = ensureDir(ARTIFACT_DIR)
  try {
    const token = await readTestLoginToken(base, 'staff')
    const browser = await launchWebkit()
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
      serviceWorkers: 'block',
    })
    await context.addCookies([{ name: 'payload-token', value: token, url: base }])
    const page = await context.newPage()
    try {
      await page.goto(`${base}/studio/earnings`, { waitUntil: 'domcontentloaded' })
      await waitForEarnings(page)
      const layout = await page.locator('[data-earnings-layout]').getAttribute('data-earnings-layout')
      if (layout !== 'chip') {
        fail(`Seeded earnings layout was ${layout || 'none'}, expected the chip state.`)
      }
      if ((await page.locator('[data-earnings-chart]').count()) !== 0) {
        fail('Chip state still rendered the month chart.')
      }
      const chip = ((await page.locator('[data-earnings-chip]').innerText()) || '').trim()
      if (!/^(Up|Down) \$[\d,.]+ from [A-Z][a-z]+$/.test(chip) && !/^Same as [A-Z][a-z]+$/.test(chip)) {
        fail(`Comparison chip copy was "${chip}".`)
      }
      const values = page.locator('[data-earnings-value]')
      if ((await values.count()) !== 4) fail('Earnings count-up nodes were missing.')
      await page.waitForTimeout(800)
      const labels = await values.evaluateAll((nodes) =>
        nodes.map((node) => ({
          final: node.getAttribute('data-earnings-value') || '',
          live: node.querySelector('span:last-child')?.textContent || '',
        })),
      )
      for (const label of labels) {
        if (label.live !== label.final) fail(`Count-up ended on ${label.live}, expected ${label.final}.`)
      }
      await screenshotPage(page, path.join(artifacts, 'earnings-chip-390.png'))
      await captureSkeleton(page, base, '/studio/earnings', 'chip')

      await page.goto(`${base}/studio/earnings?preview=bars`, { waitUntil: 'domcontentloaded' })
      await waitForEarnings(page)
      const barsLayout = await page.locator('[data-earnings-layout]').getAttribute('data-earnings-layout')
      if (barsLayout !== 'bars') fail(`Preview earnings layout was ${barsLayout || 'none'}, expected bars.`)
      if ((await page.locator('[data-earnings-chip]').count()) !== 0) {
        fail('Bars state still showed the comparison chip.')
      }
      const bars = page.locator('[data-earnings-bar]')
      const barCount = await bars.count()
      if (barCount < 3) fail(`Bars state rendered ${barCount} bars, expected at least 3.`)
      const firstBar = await bars.first().evaluate((node) => {
        const box = node.getBoundingClientRect()
        const style = getComputedStyle(node)
        return {
          width: box.width,
          radius: style.borderTopLeftRadius,
        }
      })
      if (Math.abs(firstBar.width - 24) > 2) fail(`Bar width was ${firstBar.width}px, expected about 24px.`)
      const amountFont = await page.locator('[data-earnings-chart] span').first().evaluate((node) => getComputedStyle(node).fontFamily)
      if (!/outfit/i.test(amountFont)) fail(`Bar amount font was ${amountFont}, expected Outfit.`)
      await page.waitForTimeout(700)
      await screenshotPage(page, path.join(artifacts, 'earnings-bars-390.png'))
      await captureSkeleton(page, base, '/studio/earnings?preview=bars', 'bars')

      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(`${base}/studio/earnings?preview=bars`, { waitUntil: 'domcontentloaded' })
      await waitForEarnings(page)
      const reduced = await page.locator('[data-earnings-bar]').first().evaluate((node) => {
        const style = getComputedStyle(node)
        return { animation: style.animationName, transform: style.transform }
      })
      if (reduced.animation !== 'none') fail(`Reduced motion still animated bars with ${reduced.animation}.`)
    } finally {
      await context.close()
      await browser.close()
    }
  } finally {
    stopProcess(server)
  }
  const elapsed = Date.now() - started
  if (elapsed > 120_000) fail(`Earnings chart check took ${elapsed}ms, expected under 2 minutes.`)
  console.log(`Earnings chart check passed in ${elapsed}ms.`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
