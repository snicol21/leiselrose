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
  readActiveScrollY,
  readTestLoginToken,
  screenshotPage,
  scrollActiveTo,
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
      const studio = document.documentElement.classList.contains('studio-app-shell')
      const root = document.querySelector('[data-scroll-root]')
      if (studio && root instanceof HTMLElement) {
        root.dispatchEvent(new WheelEvent('wheel', { deltaY: 920, bubbles: true, cancelable: true }))
        root.scrollBy(0, 920)
        return
      }
      const target = document.scrollingElement || document.documentElement
      target.dispatchEvent(new WheelEvent('wheel', { deltaY: 920, bubbles: true, cancelable: true }))
      window.scrollBy(0, 920)
    })()`)
  }
}

async function smoothScroll(page: Page) {
  await page.evaluate(`(() => {
    const studio = document.documentElement.classList.contains('studio-app-shell')
    const root = document.querySelector('[data-scroll-root]')
    if (studio && root instanceof HTMLElement) {
      const max = Math.max(0, root.scrollHeight - root.clientHeight)
      root.scrollTo({ top: Math.round(max * 0.62), behavior: 'smooth' })
      return
    }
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
  await scrollActiveTo(page, 520)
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
  await scrollActiveTo(page, 0)
  await page.waitForTimeout(80)
  return {
    studio,
    backGap: report.backGap,
    topGap: report.topGap,
  }
}

async function assertStudioShellGuards(page: Page) {
  await openRoute(page, '/studio/earnings')
  await page.locator('.studio-nav').waitFor({ timeout: 10_000 })
  const shell = await page.evaluate(`(() => {
    const root = document.querySelector('[data-scroll-root]')
    const html = document.documentElement
    return {
      shellClass: html.classList.contains('studio-app-shell'),
      htmlOverflow: getComputedStyle(html).overflowY,
      bodyOverflow: getComputedStyle(document.body).overflowY,
      rootOverflow: root instanceof HTMLElement ? getComputedStyle(root).overflowY : '',
      windowY: window.scrollY,
    }
  })()`) as {
    shellClass: boolean
    htmlOverflow: string
    bodyOverflow: string
    rootOverflow: string
    windowY: number
  }
  if (!shell.shellClass) fail('Studio earnings missed the server html.studio-app-shell class.')
  if (shell.rootOverflow !== 'auto' && shell.rootOverflow !== 'scroll') {
    fail(`Studio scroll root overflow-y was ${shell.rootOverflow}, expected auto.`)
  }
  if (shell.windowY !== 0) fail(`Studio window.scrollY was ${shell.windowY}, expected 0.`)
  await assertStudioDocumentDoesNotScroll(page, '/studio/earnings')

  await scrollActiveTo(page, 420)
  await page.waitForTimeout(120)
  const healerBefore = await page.evaluate(`(() => {
    const healer = document.querySelector('.fixed-chrome-heal')
    return healer instanceof HTMLElement ? getComputedStyle(healer).display : 'missing'
  })()`)
  await page.evaluate(`(() => {
    const vv = window.visualViewport
    if (!vv) return
    Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 56 })
    vv.dispatchEvent(new Event('scroll'))
    vv.dispatchEvent(new Event('resize'))
  })()`)
  await page.waitForTimeout(200)
  const shifted = await measure(page)
  if (shifted.navBottom == null || Math.abs(shifted.navBottom - shifted.innerHeight) > 2) {
    fail(
      `Studio nav bottom ${shifted.navBottom ?? 'missing'}px left the layout viewport after a screenshot-style visualViewport shift.`,
    )
  }
  const healerAfter = await page.evaluate(`(() => {
    const healer = document.querySelector('.fixed-chrome-heal')
    return healer instanceof HTMLElement ? getComputedStyle(healer).display : 'missing'
  })()`)
  if (healerAfter === 'block') fail('Studio screenshot shift ran the viewport healer.')
  if (healerBefore === 'block') fail('Studio healer was already active before the screenshot shift.')

  await openRoute(page, '/studio/sets')
  await scrollActiveTo(page, 480)
  await page.waitForTimeout(80)
  await page.locator('.studio-nav-links-mobile a[href="/studio/clients"]').click()
  await page.waitForURL('**/studio/clients', { timeout: 10_000 })
  await waitForPaintedPage(page)
  const tabDeadline = Date.now() + 4_000
  let afterTab = await readActiveScrollY(page)
  while (Date.now() < tabDeadline && afterTab > 8) {
    await page.waitForTimeout(80)
    afterTab = await readActiveScrollY(page)
  }
  if (afterTab > 8) fail(`Studio Clients tab opened at ${afterTab}, expected the top.`)

  await openRoute(page, '/studio/sets')
  await scrollActiveTo(page, 460)
  const saved = await readActiveScrollY(page)
  await page.evaluate(() => {
    const link = document.querySelector('a[href^="/studio/sets/"]:not([href="/studio/sets/new"])')
    if (link instanceof HTMLElement) link.click()
  })
  await page.waitForURL('**/studio/sets/*', { timeout: 10_000 })
  await waitForPaintedPage(page)
  await page.goBack()
  await waitForPaintedPage(page)
  const deadline = Date.now() + 8_000
  let restored = await readActiveScrollY(page)
  while (Date.now() < deadline && restored < saved - 80) {
    await page.waitForTimeout(100)
    restored = await readActiveScrollY(page)
  }
  if (saved >= 40 && restored < saved - 80) {
    fail(`Studio Back restored ${restored}, expected about ${saved}.`)
  }

  await scrollActiveTo(page, 400)
  await page.locator('.studio-nav-links-mobile a[href="/studio/sets"]').click()
  await page.waitForTimeout(500)
  const tappedTop = await readActiveScrollY(page)
  if (tappedTop > 8) fail(`Tapping the active Sets tab left scroll at ${tappedTop}.`)

  await openRoute(page, '/studio/appointments')
  await page.getByRole('button', { name: '+ Add appointment' }).click()
  const field = page.locator('#plannedStyle')
  await field.waitFor({ timeout: 8_000 })
  await field.scrollIntoViewIfNeeded()
  await field.focus()
  await page.waitForTimeout(250)
  const keyboard = await page.evaluate(`(() => {
    const field = document.querySelector('#plannedStyle')
    const nav = document.querySelector('.studio-nav')
    const root = document.querySelector('[data-scroll-root]')
    const fieldBox = field instanceof HTMLElement ? field.getBoundingClientRect() : null
    const navBox = nav instanceof HTMLElement ? nav.getBoundingClientRect() : null
    const rootBox = root instanceof HTMLElement ? root.getBoundingClientRect() : null
    return {
      fieldVisible: Boolean(
        fieldBox &&
          rootBox &&
          fieldBox.bottom > rootBox.top + 4 &&
          fieldBox.top < rootBox.bottom - 4,
      ),
      navGap: navBox ? window.innerHeight - navBox.bottom : 999,
    }
  })()`) as { fieldVisible: boolean; navGap: number }
  if (!keyboard.fieldVisible) fail('Appointment planned style field was not visible after focus.')
  if (Math.abs(keyboard.navGap) > 2) {
    fail(`Studio nav jumped after focusing the appointment field, gap ${keyboard.navGap.toFixed(1)}px.`)
  }

  await assertLastControlClearsFloatingButtons(page, '/studio/appointments', async () => {
    await page.getByRole('button', { name: '+ Add appointment' }).click()
    await page.getByRole('button', { name: 'Save appointment' }).waitFor({ timeout: 8_000 })
  }, 'Save appointment')
  await assertLastControlClearsFloatingButtons(page, '/studio/sets', async () => undefined, null)
  console.log('studio shell screenshot, restore, tap-to-top, keyboard, and clearance checks ok')
}

async function assertStudioDocumentDoesNotScroll(page: Page, route: string) {
  const report = (await page.evaluate(`(() => {
    const scrolling = document.scrollingElement || document.documentElement
    return {
      scrollHeight: scrolling.scrollHeight,
      innerHeight: window.innerHeight,
      windowY: window.scrollY,
    }
  })()`)) as { scrollHeight: number; innerHeight: number; windowY: number }
  if (report.scrollHeight > report.innerHeight) {
    fail(
      `${route} document.scrollingElement.scrollHeight ${report.scrollHeight} exceeded window.innerHeight ${report.innerHeight}.`,
    )
  }
  if (report.windowY !== 0) fail(`${route} window.scrollY was ${report.windowY}, expected 0.`)
}

async function assertLastControlClearsFloatingButtons(
  page: Page,
  route: string,
  prepare: () => Promise<void>,
  namedControl: string | null,
) {
  await openRoute(page, route)
  await page.locator('.studio-nav').waitFor({ timeout: 10_000 })
  await prepare()
  await scrollActiveTo(page, 'bottom')
  await page.waitForTimeout(200)
  await assertStudioDocumentDoesNotScroll(page, route)
  const report = (await page.evaluate(`(() => {
    const root = document.querySelector('[data-scroll-root]')
    const named = ${JSON.stringify(namedControl)}
    const controls = Array.from((root || document).querySelectorAll('a, button, input, select, textarea'))
      .filter((node) => node instanceof HTMLElement)
      .filter((node) => {
        const style = getComputedStyle(node)
        if (style.display === 'none' || style.visibility === 'hidden') return false
        const box = node.getBoundingClientRect()
        return box.width > 0 && box.height > 0
      })
    const last = named
      ? controls.find((node) => (node.textContent || '').replace(/\\s+/g, ' ').trim() === named) || controls[controls.length - 1]
      : controls[controls.length - 1]
    const fabs = ['.floating-back', '.back-to-top']
      .map((selector) => document.querySelector(selector))
      .filter((node) => node instanceof HTMLElement)
      .filter((node) => {
        const style = getComputedStyle(node)
        return style.display !== 'none' && style.visibility !== 'hidden' && Number.parseFloat(style.opacity) > 0.05
      })
    const boxOf = (node) => {
      const box = node.getBoundingClientRect()
      return { top: box.top, right: box.right, bottom: box.bottom, left: box.left }
    }
    const hits = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom)
    const lastBox = last instanceof HTMLElement ? boxOf(last) : null
    const overlaps = lastBox
      ? fabs.filter((fab) => hits(lastBox, boxOf(fab))).map((fab) => fab.className)
      : ['missing-control']
    return {
      lastLabel: last instanceof HTMLElement ? (last.textContent || last.getAttribute('aria-label') || last.tagName).replace(/\\s+/g, ' ').trim() : '',
      overlaps,
    }
  })()`)) as { lastLabel: string; overlaps: string[] }
  if (report.overlaps.length) {
    const shot = await saveFailureShot(page, `${route}-fab-overlap`)
    fail(
      `${route} last control "${report.lastLabel}" intersected ${report.overlaps.join(', ')} after scrolling to the bottom. Screenshot: ${shot}`,
    )
  }
}

async function driveRoute(page: Page, spec: ScrollPinRoute) {
  const label = spec.path === '/' ? 'home' : spec.path
  await openRoute(page, spec.path)
  if (spec.studio) await assertStudioDocumentDoesNotScroll(page, spec.path)
  const baseline = await captureBaseline(page, spec.studio, label)
  const startY = await readActiveScrollY(page)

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

  const endY = await readActiveScrollY(page)
  const maxScroll = (await page.evaluate(`(() => {
    const studio = document.documentElement.classList.contains('studio-app-shell')
    const root = document.querySelector('[data-scroll-root]')
    if (studio && root instanceof HTMLElement) return Math.max(0, root.scrollHeight - root.clientHeight)
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  })()`)) as number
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
    await assertStudioShellGuards(staffPage)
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
