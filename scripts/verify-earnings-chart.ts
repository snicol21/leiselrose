import 'dotenv/config'
import path from 'node:path'
import { studioMonthShortLabel } from '../src/lib/earnings-motion'
import { studioMonthKey } from '../src/lib/studio-time'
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

async function visibleChartState(page: import('@playwright/test').Page) {
  return page.locator('[data-earnings-chart]').evaluate((chart) => {
    const columns = Array.from(chart.querySelectorAll('[class*="chartCol"]')).filter((node) => {
      const box = node.getBoundingClientRect()
      return box.width > 0 && box.height > 0
    })
    const labels = columns.map((column) => (column.querySelector('[class*="chartLabel"]')?.textContent || '').trim())
    const amounts = columns.map((column) => (column.querySelector('[class*="chartAmount"]')?.textContent || '').trim())
    const bars = columns.map((column) => {
      const bar = column.querySelector('[data-earnings-bar]')
      return bar ? bar.getBoundingClientRect().height : 0
    })
    return {
      labels,
      amounts,
      bars,
      lastLabel: labels[labels.length - 1] || '',
      scrollWidth: chart.scrollWidth,
      clientWidth: chart.clientWidth,
    }
  })
}

async function assertPhoneChartFits(page: import('@playwright/test').Page) {
  const currentKey = studioMonthKey(new Date())
  if (!currentKey) fail('Could not read the current studio month.')
  const currentLabel = studioMonthShortLabel(currentKey)
  const chart = await visibleChartState(page)
  if (chart.lastLabel !== currentLabel) {
    fail(`Last visible chart label was ${chart.lastLabel || 'none'}, expected ${currentLabel}.`)
  }
  if (chart.scrollWidth > chart.clientWidth) {
    fail(`Phone chart scrolled horizontally: scrollWidth ${chart.scrollWidth}, clientWidth ${chart.clientWidth}.`)
  }
  if (chart.labels.length > 6) {
    fail(`Phone chart showed ${chart.labels.length} months, expected at most 6.`)
  }
  for (const [index, amount] of chart.amounts.entries()) {
    if (amount === '$0' && Math.abs((chart.bars[index] || 0) - 2) > 1) {
      fail(`Zero month ${chart.labels[index] || index} bar height was ${chart.bars[index]}px, expected a 2px stub.`)
    }
  }
  return chart
}

async function captureSkeleton(
  page: import('@playwright/test').Page,
  base: string,
  href: string,
  expected: 'plain' | 'bars',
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
  if ((await page.locator('.route-pending-skeleton [data-earnings-chip]').count()) !== 0) {
    fail('Earnings skeleton still showed the comparison chip.')
  }
  if (expected === 'plain') {
    if ((await page.locator('.route-pending-skeleton [data-earnings-chart]').count()) !== 0) {
      fail('Plain skeleton still showed the month chart.')
    }
  } else {
    if ((await page.locator('.route-pending-skeleton [data-earnings-chart="bars"]').count()) === 0) {
      fail('Bars skeleton was missing the slim month chart.')
    }
    const barWidth = await page.locator('.route-pending-skeleton [class*="chartBar"]').evaluateAll((nodes) => {
      const visible = nodes.find((node) => node.getBoundingClientRect().width > 0)
      return visible ? visible.getBoundingClientRect().width : 0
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
      if (layout !== 'bars' && layout !== 'plain') {
        fail(`Seeded earnings layout was ${layout || 'none'}, expected bars or plain.`)
      }
      if ((await page.locator('[data-earnings-chip]').count()) !== 0) {
        fail('Earnings page still showed the comparison chip.')
      }
      const values = page.locator('[data-earnings-value]')
      if ((await values.count()) !== 4) fail('Earnings count-up nodes were missing.')
      await page.waitForFunction(() => {
        const nodes = Array.from(document.querySelectorAll('[data-earnings-value]'))
        return (
          nodes.length === 4 &&
          nodes.every((node) => {
            const final = node.getAttribute('data-earnings-value') || ''
            const live = node.querySelector('span:last-child')?.textContent || ''
            return Boolean(final) && live === final
          })
        )
      }, undefined, { timeout: 5_000 })
      const labels = await values.evaluateAll((nodes) =>
        nodes.map((node) => ({
          final: node.getAttribute('data-earnings-value') || '',
          live: node.querySelector('span:last-child')?.textContent || '',
        })),
      )
      for (const label of labels) {
        if (label.live !== label.final) fail(`Count-up ended on ${label.live}, expected ${label.final}.`)
      }
      const statBoxes = await page.locator('[data-earnings-layout] .panel.stat').evaluateAll((nodes) =>
        nodes.map((node) => {
          const box = node.getBoundingClientRect()
          return { height: box.height, width: box.width }
        }),
      )
      if (statBoxes.length !== 4) fail(`Earnings showed ${statBoxes.length} stat cards, expected 4.`)
      const firstHeight = statBoxes[0]?.height || 0
      if (statBoxes.some((box) => Math.abs(box.height - firstHeight) > 2)) {
        fail('Earnings stat cards were not evenly sized.')
      }
      await screenshotPage(page, path.join(artifacts, 'earnings-stats-390.png'))
      if (layout === 'bars') {
        await page.waitForTimeout(700)
        const chart = await assertPhoneChartFits(page)
        if (chart.amounts.some((amount) => !amount.trim())) {
          fail(`Chart amounts were ${chart.amounts.join(', ')}.`)
        }
        if (chart.bars.some((height) => height <= 0) || Math.max(...chart.bars) < 8) {
          fail(`Chart bars were too short: ${chart.bars.join(', ')}.`)
        }
        await page.locator('[data-earnings-chart]').scrollIntoViewIfNeeded()
        await screenshotPage(page, path.join(artifacts, 'earnings-chart-390.png'))
      }
      await captureSkeleton(page, base, '/studio/earnings', layout === 'bars' ? 'bars' : 'plain')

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
      await page.waitForTimeout(700)
      const previewChart = await assertPhoneChartFits(page)
      const firstBar = await bars.evaluateAll((nodes) => {
        const visible = nodes.find((node) => node.getBoundingClientRect().width > 0)
        if (!visible) return { width: 0, radius: '' }
        const box = visible.getBoundingClientRect()
        return {
          width: box.width,
          radius: getComputedStyle(visible).borderTopLeftRadius,
        }
      })
      if (Math.abs(firstBar.width - 24) > 2) fail(`Bar width was ${firstBar.width}px, expected about 24px.`)
      const amountFont = await page.locator('[data-earnings-chart] span').evaluateAll((nodes) => {
        const visible = nodes.find((node) => node.getBoundingClientRect().width > 0)
        return visible ? getComputedStyle(visible).fontFamily : ''
      })
      if (!/outfit/i.test(amountFont)) fail(`Bar amount font was ${amountFont}, expected Outfit.`)
      if (studioMonthKey(new Date()) === '2027-01' && previewChart.labels.join(',') !== 'Aug,Sep,Oct,Nov,Dec,Jan') {
        fail(`Preview phone labels were ${previewChart.labels.join(', ')}, expected Aug through Jan.`)
      }
      await page.locator('[data-earnings-chart]').scrollIntoViewIfNeeded()
      await screenshotPage(page, path.join(artifacts, 'earnings-bars-390.png'))
      await captureSkeleton(page, base, '/studio/earnings?preview=bars', 'bars')

      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(`${base}/studio/earnings?preview=bars`, { waitUntil: 'domcontentloaded' })
      await waitForEarnings(page)
      const reduced = await page.locator('[data-earnings-bar]').evaluateAll((nodes) => {
        const visible = nodes.filter((node) => node.getBoundingClientRect().width > 0)
        const target = visible[visible.length - 1]
        if (!target) return { animation: '', height: 0 }
        const style = getComputedStyle(target)
        return { animation: style.animationName, height: target.getBoundingClientRect().height }
      })
      if (reduced.animation !== 'none') fail(`Reduced motion still animated bars with ${reduced.animation}.`)
      if (reduced.height < 2) fail(`Reduced motion bar height was ${reduced.height}px.`)
      await assertPhoneChartFits(page)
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
