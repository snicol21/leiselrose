import 'dotenv/config'
import { existsSync } from 'node:fs'
import {
  VERIFY_BASE_URL,
  fail,
  launchWebkit,
  newPhoneContext,
  scrollActiveTo,
  staffStoragePath,
  waitForAppReady,
  waitForPaintedPage,
} from './verify-lib'

type PinReport = {
  innerHeight: number
  navGap: number
  backGap: number
  topGap: number
  navParent: string
  backParent: string
  topParent: string
}

async function measurePin(page: import('@playwright/test').Page): Promise<PinReport> {
  return page.evaluate(`(() => {
    const nav = document.querySelector('.studio-nav')
    const back = document.querySelector('.floating-back')
    const top = document.querySelector('.back-to-top')
    const parentName = (node) => {
      if (!(node instanceof HTMLElement) || !node.parentElement) return ''
      const parent = node.parentElement
      return parent.tagName.toLowerCase() + (parent.className ? '.' + String(parent.className).trim().split(/\\s+/)[0] : '')
    }
    const gap = (node) => {
      if (!(node instanceof HTMLElement)) return 999
      return window.innerHeight - node.getBoundingClientRect().bottom
    }
    return {
      innerHeight: window.innerHeight,
      navGap: gap(nav),
      backGap: gap(back),
      topGap: gap(top),
      navParent: parentName(nav),
      backParent: parentName(back),
      topParent: parentName(top),
    }
  })()`)
}

function assertPinned(report: PinReport, baseline: PinReport, label: string) {
  if (Math.abs(report.navGap) > 2) {
    fail(`${label} studio nav bottom gap ${report.navGap.toFixed(1)}px was more than 2px from the viewport bottom.`)
  }
  if (Math.abs(report.backGap - baseline.backGap) > 2) {
    fail(
      `${label} floating back gap ${report.backGap.toFixed(1)}px drifted from ${baseline.backGap.toFixed(1)}px.`,
    )
  }
  if (Math.abs(report.topGap - baseline.topGap) > 2) {
    fail(`${label} back-to-top gap ${report.topGap.toFixed(1)}px drifted from ${baseline.topGap.toFixed(1)}px.`)
  }
}

async function main() {
  const started = Date.now()
  await waitForAppReady()
  const storage = staffStoragePath()
  if (!existsSync(storage)) fail('Staff storage state is missing. Run pnpm verify:login.')

  const browser = await launchWebkit()
  const context = await newPhoneContext(browser, {
    standalone: true,
    storageState: storage,
  })
  const page = await context.newPage()
  try {
    await page.goto(`${VERIFY_BASE_URL}/studio`, { waitUntil: 'load' })
    await waitForPaintedPage(page)
    await page.locator('.studio-nav').waitFor({ timeout: 10_000 })
    await page.locator('#homepage-spotlight-title').waitFor({ timeout: 10_000 })
    await page.locator('.floating-back').waitFor({ timeout: 10_000 })
    await page.locator('.back-to-top').waitFor({ timeout: 10_000 })

    const baseline = await measurePin(page)
    if (
      baseline.navParent !== 'div.site-shell' &&
      baseline.navParent !== 'body.has-studio-nav' &&
      baseline.navParent !== 'body'
    ) {
      fail(`Studio nav parent was ${baseline.navParent}, expected the Studio shell.`)
    }
    if (baseline.backParent !== 'body.has-studio-nav' && baseline.backParent !== 'body') {
      fail(`Floating back parent was ${baseline.backParent}, expected body.`)
    }
    if (baseline.topParent !== 'body.has-studio-nav' && baseline.topParent !== 'body') {
      fail(`Back-to-top parent was ${baseline.topParent}, expected body.`)
    }
    assertPinned(baseline, baseline, 'initial studio home')

    await page.locator('#homepage-spotlight-title').scrollIntoViewIfNeeded()
    await page.locator('#homepage-spotlight-title').focus()
    await page.locator('#homepage-spotlight-title').blur()
    await page.waitForTimeout(200)
    assertPinned(await measurePin(page), baseline, 'after focusing and blurring Spotlight title')

    await page.locator('#homepage-spotlight-tag').scrollIntoViewIfNeeded()
    await page.locator('#homepage-spotlight-tag').focus()
    await page.locator('#homepage-spotlight-tag').selectOption({ index: 1 })
    await page.locator('#homepage-spotlight-tag').blur()
    await page.waitForTimeout(200)
    assertPinned(await measurePin(page), baseline, 'after opening and closing Spotlight tag')

    await scrollActiveTo(page, 'bottom')
    await page.waitForTimeout(150)
    assertPinned(await measurePin(page), baseline, 'after scrolling to the bottom')
    await scrollActiveTo(page, 0)
    await page.waitForTimeout(150)
    assertPinned(await measurePin(page), baseline, 'after scrolling back to the top')

    await page.goto(`${VERIFY_BASE_URL}/studio/sets`, { waitUntil: 'load' })
    await waitForPaintedPage(page)
    await page.goBack()
    await waitForPaintedPage(page)
    await page.locator('.studio-nav').waitFor({ timeout: 10_000 })
    await page.locator('.floating-back').waitFor({ timeout: 10_000 })
    await page.locator('.back-to-top').waitFor({ timeout: 10_000 })
    assertPinned(await measurePin(page), baseline, 'after history back')
  } finally {
    await context.close()
    await browser.close()
  }

  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  if (Date.now() - started > 120_000) fail(`verify:fixed-bottom took ${seconds}s.`)
  console.log(`verify:fixed-bottom finished in ${seconds}s`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
