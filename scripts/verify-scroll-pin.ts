import 'dotenv/config'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { devices, type Browser, type BrowserContext, type Page } from '@playwright/test'
import {
  VERIFY_BASE_URL,
  ensureDir,
  fail,
  firstPublishedLookbookSetPath,
  launchWebkit,
  readTestLoginToken,
  screenshotPage,
  staffStoragePath,
  verifyArtifactDir,
  waitForAppReady,
  waitForPaintedPage,
  emulateStandalone,
} from './verify-lib'
import {
  SCROLL_PIN_MEASURE_JS,
  scrollPinFailures,
  scrollPinRoutes,
  type ScrollPinBaseline,
  type ScrollPinReport,
  type ScrollPinRoute,
} from './scroll-pin-measure'

const SAMPLE_COUNT = 8
const SAMPLE_GAP_MS = 45
const TIME_BUDGET_MS = 120_000

async function measure(page: Page): Promise<ScrollPinReport> {
  return page.evaluate(SCROLL_PIN_MEASURE_JS) as Promise<ScrollPinReport>
}

async function saveFailureShot(page: Page, label: string) {
  const dir = ensureDir(path.join(verifyArtifactDir(), 'scroll-pin'))
  const file = path.join(dir, `${label.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-fail.png`)
  await screenshotPage(page, file)
  return file
}

async function assertSample(
  page: Page,
  baseline: ScrollPinBaseline,
  label: string,
) {
  const report = await measure(page)
  const failures = scrollPinFailures(report, baseline, label)
  if (failures.length) {
    const shot = await saveFailureShot(page, label)
    fail(`${failures.join(' ')} Screenshot: ${shot}`)
  }
  return report
}

async function sampleDuring(page: Page, baseline: ScrollPinBaseline, label: string) {
  const reports: ScrollPinReport[] = []
  for (let index = 0; index < SAMPLE_COUNT; index += 1) {
    reports.push(await assertSample(page, baseline, `${label} sample ${index + 1}`))
    await page.waitForTimeout(SAMPLE_GAP_MS)
  }
  return reports
}

async function flickTouch(page: Page) {
  const viewport = page.viewportSize()
  if (!viewport) fail('Phone viewport was missing.')
  const x = Math.round(viewport.width / 2)
  const startY = Math.round(viewport.height * 0.78)
  const endY = Math.round(viewport.height * 0.28)
  await page.touchscreen.tap(x, startY)
  await page.mouse.move(x, startY)
  await page.mouse.down()
  for (let step = 1; step <= 10; step += 1) {
    const y = Math.round(startY + ((endY - startY) * step) / 10)
    await page.mouse.move(x, y)
  }
  await page.mouse.up()
}

async function wheelFlick(page: Page) {
  const viewport = page.viewportSize()
  if (!viewport) fail('Phone viewport was missing.')
  await page.mouse.move(Math.round(viewport.width / 2), Math.round(viewport.height / 2))
  try {
    await page.mouse.wheel(0, 920)
  } catch {
    await page.evaluate(`(() => {
      const target = document.scrollingElement || document.documentElement
      target.dispatchEvent(new WheelEvent('wheel', { deltaY: 920, bubbles: true, cancelable: true }))
      window.scrollBy(0, 920)
    })()`)
  }
}

async function smoothScroll(page: Page) {
  await page.evaluate(`(() => {
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    window.scrollTo({ top: Math.round(max * 0.62), behavior: 'smooth' })
  })()`)
}

async function openRoute(page: Page, route: string) {
  await page.goto(`${VERIFY_BASE_URL}${route}`, { waitUntil: 'load' })
  await waitForPaintedPage(page)
}

async function captureBaseline(page: Page, studio: boolean, label: string): Promise<ScrollPinBaseline> {
  if (studio) await page.locator('.studio-nav').waitFor({ timeout: 10_000 })
  await page.evaluate('window.scrollTo(0, Math.min(520, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)))')
  await page.waitForTimeout(280)
  const report = await measure(page)
  if (studio && (!report.navPresent || report.navBottom == null)) {
    fail(`${label} studio nav was missing before scroll.`)
  }
  if (studio && report.navBottom != null && Math.abs(report.navBottom - report.visualHeight) > 2) {
    const shot = await saveFailureShot(page, `${label}-baseline`)
    fail(
      `${label} studio nav bottom ${report.navBottom.toFixed(1)}px was more than 2px from visualViewport.height ${report.visualHeight.toFixed(1)} before the flick. Screenshot: ${shot}`,
    )
  }
  await page.evaluate('window.scrollTo(0, 0)')
  await page.waitForTimeout(80)
  return {
    studio,
    backGap: report.backGap,
    topGap: report.topGap,
  }
}

async function driveRoute(page: Page, spec: ScrollPinRoute) {
  const label = spec.path === '/' ? 'home' : spec.path
  await openRoute(page, spec.path)
  const baseline = await captureBaseline(page, spec.studio, label)
  const startY = (await page.evaluate('window.scrollY')) as number

  const touchFlick = flickTouch(page)
  await sampleDuring(page, baseline, `${label} touch momentum`)
  await touchFlick
  await sampleDuring(page, baseline, `${label} after touch`)

  const wheel = wheelFlick(page)
  await sampleDuring(page, baseline, `${label} wheel momentum`)
  await wheel
  await sampleDuring(page, baseline, `${label} after wheel`)

  const smooth = smoothScroll(page)
  await sampleDuring(page, baseline, `${label} smooth momentum`)
  await smooth
  await page.waitForTimeout(120)
  await sampleDuring(page, baseline, `${label} after smooth`)

  const endY = (await page.evaluate('window.scrollY')) as number
  const maxScroll = (await page.evaluate(
    'Math.max(0, document.documentElement.scrollHeight - window.innerHeight)',
  )) as number
  if (maxScroll > 80 && endY <= startY && endY < 40) {
    const shot = await saveFailureShot(page, `${label}-noscroll`)
    fail(`${label} did not scroll during thumb flicks. Screenshot: ${shot}`)
  }
  console.log(`${label} samples ok scrollY=${endY.toFixed(0)} max=${maxScroll.toFixed(0)}`)
}

async function newIphone14Context(
  browser: Browser,
  opts: { storageState?: string } = {},
): Promise<BrowserContext> {
  const iphone14 = devices['iPhone 14']
  const context = await browser.newContext({
    ...iphone14,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'dark',
    storageState: opts.storageState && opts.storageState.length > 0 ? opts.storageState : undefined,
  })
  await emulateStandalone(context)
  return context
}

async function staffState(base: string) {
  const storage = staffStoragePath()
  if (existsSync(storage)) return storage
  const token = await readTestLoginToken(base, 'staff')
  return {
    cookies: [
      {
        name: 'payload-token',
        value: token,
        domain: new URL(base).hostname,
        path: '/',
        expires: Math.floor(Date.now() / 1000) + 60 * 60 * 24,
        httpOnly: true,
        secure: false,
        sameSite: 'Lax' as const,
      },
    ],
    origins: [],
  }
}

async function main() {
  const started = Date.now()
  await waitForAppReady()
  const routes = scrollPinRoutes(await firstPublishedLookbookSetPath())

  const browser = await launchWebkit()
  const publicContext = await newIphone14Context(browser)
  const publicPage = await publicContext.newPage()
  const staff = await staffState(VERIFY_BASE_URL)
  const staffContext = await newIphone14Context(browser, {
    storageState: typeof staff === 'string' ? staff : undefined,
  })
  if (typeof staff !== 'string') {
    await staffContext.addCookies([
      {
        name: 'payload-token',
        value: staff.cookies[0]?.value ?? '',
        url: VERIFY_BASE_URL,
      },
    ])
  }
  const staffPage = await staffContext.newPage()

  try {
    for (const route of routes) {
      await driveRoute(route.staff ? staffPage : publicPage, route)
      if (Date.now() - started > TIME_BUDGET_MS) {
        fail(`verify:scroll-pin exceeded 120s at ${((Date.now() - started) / 1000).toFixed(1)}s.`)
      }
    }
  } catch (error) {
    const page = staffPage.url().includes('/studio') ? staffPage : publicPage
    try {
      await saveFailureShot(page, 'scroll-pin-fail')
    } catch {
      void 0
    }
    throw error
  } finally {
    await staffContext.close()
    await publicContext.close()
    await browser.close()
  }

  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  if (Date.now() - started > TIME_BUDGET_MS) fail(`verify:scroll-pin took ${seconds}s.`)
  console.log(`verify:scroll-pin finished in ${seconds}s`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
