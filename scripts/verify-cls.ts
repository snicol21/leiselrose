import 'dotenv/config'
import {
  DESKTOP_VIEWPORT,
  PHONE_VIEWPORT,
  VERIFY_BASE_URL,
  fail,
  launchChromium,
  newDesktopContext,
  newPhoneContext,
  waitForAppReady,
} from './verify-lib'

const ROUTES = ['/', '/lookbook', '/login', '/about', '/privacy'] as const
const CLS_LIMIT = 0.05

async function measure(viewport: { width: number; height: number }) {
  const browser = await launchChromium()
  const context =
    viewport.width === PHONE_VIEWPORT.width
      ? await newPhoneContext(browser)
      : await newDesktopContext(browser)
  const page = await context.newPage()
  await page.addInitScript(() => {
    const state = window as Window & { __lrCls?: number }
    state.__lrCls = 0
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number }
        if (!shift.hadRecentInput) state.__lrCls = (state.__lrCls || 0) + (shift.value || 0)
      }
    })
    observer.observe({ type: 'layout-shift', buffered: true })
  })
  try {
    for (const route of ROUTES) {
      await page.goto(`${VERIFY_BASE_URL}${route}`, { waitUntil: 'load' })
      await page.waitForFunction(() => {
        const loading = document.querySelector('.delayed-loading.is-visible, .route-pending-skeleton')
        return !loading && Boolean(document.querySelector('.site-shell'))
      }, { timeout: 20_000 })
      await page.waitForTimeout(400)
      const cls = await page.evaluate(() => (window as Window & { __lrCls?: number }).__lrCls || 0)
      console.log(`${viewport.width} ${route} CLS ${cls.toFixed(4)}`)
      if (cls > CLS_LIMIT) fail(`${route} at ${viewport.width}px CLS ${cls.toFixed(4)} exceeded ${CLS_LIMIT}.`)
    }
    await page.goto(`${VERIFY_BASE_URL}/`, { waitUntil: 'load' })
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Lookbook' }).click()
    await page.waitForFunction(() => {
      const loading = document.querySelector('.delayed-loading.is-visible, .route-pending-skeleton')
      return !loading && Boolean(document.querySelector('.site-shell'))
    }, { timeout: 20_000 })
    await page.waitForTimeout(400)
    const navCls = await page.evaluate(() => (window as Window & { __lrCls?: number }).__lrCls || 0)
    console.log(`${viewport.width} home-to-lookbook CLS ${navCls.toFixed(4)}`)
    if (navCls > CLS_LIMIT) {
      fail(`Home to Lookbook at ${viewport.width}px CLS ${navCls.toFixed(4)} exceeded ${CLS_LIMIT}.`)
    }
  } finally {
    await context.close()
    await browser.close()
  }
}

async function main() {
  await waitForAppReady()
  await measure(PHONE_VIEWPORT)
  await measure(DESKTOP_VIEWPORT)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
