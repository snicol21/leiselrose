import { expect, test, type Page } from '@playwright/test'

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'leisel@example.com'
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'ci-admin-password-not-for-production'

type ShellMetrics = {
  viewportHeight: number
  scrollTop: number
  scrollHeight: number
  scrollClientHeight: number
  scrollBottom: number
  headerBottom: number
  navTop: number | null
  pageEnterTransform: string
  pending: boolean
  sampleHits: string[]
}

async function loginAsAdmin(page: Page) {
  const response = await page.request.post('/api/auth/login', {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  })
  expect(response.ok()).toBe(true)
}

async function emulateStandalone(page: Page) {
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'display-mode', value: 'standalone' }],
  })
}

async function readShellMetrics(page: Page): Promise<ShellMetrics> {
  return page.evaluate(() => {
    const scroll = document.querySelector('.site-scroll')
    const header = document.querySelector('.site-header')
    const nav = document.querySelector('.studio-nav')
    const pageEnter = document.querySelector('.page-enter')
    if (!(scroll instanceof HTMLElement) || !(header instanceof HTMLElement)) {
      throw new Error('Shared site shell is missing')
    }
    const scrollBox = scroll.getBoundingClientRect()
    const headerBox = header.getBoundingClientRect()
    const navBox = nav instanceof HTMLElement ? nav.getBoundingClientRect() : null
    const fractions = [0.35, 0.55, 0.75]
    const sampleHits = fractions.map((fraction) => {
      const x = scrollBox.left + scrollBox.width / 2
      const y = scrollBox.top + scrollBox.height * fraction
      const hit = document.elementFromPoint(x, y)
      if (!hit) return 'none'
      if (hit.closest('.site-scroll')) return 'scroll'
      if (hit.closest('.studio-nav')) return 'nav'
      if (hit.closest('.site-header')) return 'header'
      return hit.className || hit.tagName
    })
    return {
      viewportHeight: window.innerHeight,
      scrollTop: scrollBox.top,
      scrollHeight: scroll.scrollHeight,
      scrollClientHeight: scroll.clientHeight,
      scrollBottom: scrollBox.bottom,
      headerBottom: headerBox.bottom,
      navTop: navBox && navBox.height > 0 ? navBox.top : null,
      pageEnterTransform: pageEnter ? getComputedStyle(pageEnter).transform : 'missing',
      pending: Boolean(document.querySelector('.is-route-pending')),
      sampleHits,
    }
  })
}

async function expectCleanShell(page: Page) {
  await expect(page.locator('.site-scroll')).toBeVisible()
  await expect(page.locator('.page-enter')).toBeVisible()
  await page.waitForTimeout(400)
  const metrics = await readShellMetrics(page)
  expect(metrics.pending).toBe(false)
  expect(metrics.scrollClientHeight).toBeGreaterThan(metrics.viewportHeight * 0.45)
  expect(metrics.scrollTop).toBeGreaterThanOrEqual(metrics.headerBottom - 1)
  if (metrics.navTop != null) {
    expect(metrics.scrollBottom).toBeLessThanOrEqual(metrics.navTop + 1)
    expect(metrics.scrollBottom).toBeGreaterThan(metrics.navTop - 2)
  } else {
    expect(metrics.scrollBottom).toBeGreaterThan(metrics.viewportHeight * 0.85)
  }
  expect(metrics.pageEnterTransform === 'none' || metrics.pageEnterTransform === 'matrix(1, 0, 0, 1, 0, 0)').toBe(
    true,
  )
  expect(metrics.sampleHits.every((hit) => hit === 'scroll')).toBe(true)
}

async function openStudioTab(page: Page, label: string) {
  await page.locator('.studio-nav').getByRole('link', { name: label, exact: true }).click()
}

test.describe('iOS PWA route clip shell', () => {
  test.describe.configure({ timeout: 120000 })
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })

  test('keeps the scroll viewport filled after public route changes', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expectCleanShell(page)

    await page.getByRole('link', { name: 'Explore the lookbook' }).click()
    await page.waitForURL('**/lookbook')
    await expectCleanShell(page)

    await page.goto('/login', { waitUntil: 'domcontentloaded' })
    await expectCleanShell(page)

    await page.goto('/legal', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Legal notes' })).toBeVisible()
    await expectCleanShell(page)
  })

  test('keeps the scroll viewport filled after studio tab changes in standalone mode', async ({ page }) => {
    await emulateStandalone(page)
    await loginAsAdmin(page)
    await page.goto('/studio', { waitUntil: 'domcontentloaded' })
    await expectCleanShell(page)

    await openStudioTab(page, 'Sets')
    await page.waitForURL('**/studio/sets')
    await expectCleanShell(page)

    await openStudioTab(page, 'Clients')
    await page.waitForURL('**/studio/clients')
    await expectCleanShell(page)

    await page.goto('/lookbook', { waitUntil: 'domcontentloaded' })
    await expectCleanShell(page)

    await page.goto('/my-nails', { waitUntil: 'domcontentloaded' })
    await expectCleanShell(page)

    await page.goto('/studio/sets', { waitUntil: 'domcontentloaded' })
    await page.getByRole('link', { name: 'Log set' }).click()
    await page.waitForURL('**/studio/sets/new')
    await expectCleanShell(page)

    await page.goto('/legal', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Legal notes' })).toBeVisible()
    await expectCleanShell(page)
  })
})
