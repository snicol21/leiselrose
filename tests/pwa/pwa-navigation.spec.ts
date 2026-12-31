import { expect, test } from '@playwright/test'
import sharp from 'sharp'
import {
  applyStaffAuth,
  assertNoPageErrors,
  assertNoStuckRouteChrome,
  assertPhonePwaShell,
  attachPageErrorCollector,
  emulateStandalonePwa,
  isStandaloneProject,
  staffAuthConfigured,
  waitForHydratedShell,
} from './pwa-harness'

const TOGGLE_ROUTES = [
  { path: '/', heading: /Hand-painted nails/ },
  { path: '/lookbook', heading: 'Finished sets' },
  { path: '/privacy', heading: 'Privacy policy' },
  { path: '/login', heading: 'Sign in' },
] as const

async function assertPaintedRoute(
  page: import('@playwright/test').Page,
  heading: string | RegExp,
  standalone: boolean,
) {
  await waitForHydratedShell(page)
  await assertPhonePwaShell(page, standalone)
  await assertNoStuckRouteChrome(page)
  await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible()
  const paint = await page.evaluate(() => {
    const enter = document.querySelector('.page-enter')
    const main = document.querySelector('.site-main')
    const enterStyle = enter instanceof HTMLElement ? getComputedStyle(enter) : null
    const mainBox = main instanceof HTMLElement ? main.getBoundingClientRect() : null
    return {
      enterOpacity: enterStyle?.opacity ?? 'missing',
      enterVisibility: enterStyle?.visibility ?? 'missing',
      mainHeight: mainBox?.height ?? 0,
      mainText: (main?.textContent || '').trim().length,
      pending: Boolean(document.querySelector('.site-main.is-route-pending, .route-pending-skeleton')),
    }
  })
  expect(paint.enterOpacity).toBe('1')
  expect(paint.enterVisibility).toBe('visible')
  expect(paint.mainHeight).toBeGreaterThan(40)
  expect(paint.mainText).toBeGreaterThan(20)
  expect(paint.pending).toBe(false)
}

test.describe('PWA public route toggling', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test.beforeEach(async ({ page }, testInfo) => {
    if (isStandaloneProject(testInfo)) {
      await emulateStandalonePwa(page)
    }
  })

  test('rapid toggles across public pages keep painted content', async ({ page }, testInfo) => {
    const errors = attachPageErrorCollector(page)
    const standalone = isStandaloneProject(testInfo)

    await page.goto('/', { waitUntil: 'load' })
    await assertPaintedRoute(page, /Hand-painted nails/, standalone)

    for (let round = 0; round < 3; round += 1) {
      for (const route of TOGGLE_ROUTES) {
        if (route.path === '/') {
          await page.locator('.site-header').getByRole('link', { name: 'Leisel Rose home' }).click()
        } else if (route.path === '/lookbook') {
          await page.getByRole('link', { name: 'Lookbook', exact: true }).first().click()
        } else if (route.path === '/privacy') {
          await page.getByRole('link', { name: 'Privacy', exact: true }).first().click()
        } else {
          await page.getByRole('link', { name: 'Sign in', exact: true }).first().click()
        }
        await expect(page).toHaveURL(new RegExp(`${route.path === '/' ? '/$' : `${route.path}(?:[?#]|$)`}`))
        await assertPaintedRoute(page, route.heading, standalone)
      }
    }

    await assertNoPageErrors(errors)
  })

  test('lookbook to home paints immediately and header Lookbook starts at the top', async ({
    page,
  }, testInfo) => {
    const errors = attachPageErrorCollector(page)
    const standalone = isStandaloneProject(testInfo)

    await page.goto('/lookbook', { waitUntil: 'load' })
    await assertPaintedRoute(page, 'Finished sets', standalone)

    const saved = await page.evaluate(() => {
      const max = Math.max(
        0,
        Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight,
      )
      const top = Math.min(max, Math.max(480, Math.floor(window.innerHeight * 1.2)))
      window.scrollTo(0, top)
      return window.scrollY
    })
    expect(saved).toBeGreaterThan(200)

    await page.locator('.site-header').getByRole('link', { name: 'Leisel Rose home' }).click()
    await expect(page).toHaveURL(/\/$/)
    await assertPaintedRoute(page, /Hand-painted nails/, standalone)

    const homePaint = await page.screenshot({ animations: 'disabled' })
    const stats = await sharp(homePaint).stats()
    const maxStdev = Math.max(...stats.channels.slice(0, 3).map((channel) => channel.stdev))
    expect(maxStdev, 'home viewport stayed blank after leaving a scrolled lookbook').toBeGreaterThan(8)

    const homeScroll = await page.evaluate(() => window.scrollY)
    expect(homeScroll).toBeLessThan(40)

    await page.getByRole('link', { name: 'Lookbook', exact: true }).first().click()
    await expect(page).toHaveURL(/\/lookbook(?:[?#]|$)/)
    await assertPaintedRoute(page, 'Finished sets', standalone)
    await expect
      .poll(async () => page.evaluate(() => window.scrollY))
      .toBeLessThan(40)

    const card = page.locator('.lookbook-grid a[href^="/lookbook/"]').first()
    if ((await card.count()) > 0) {
      const restoredFrom = await page.evaluate(() => {
        const max = Math.max(
          0,
          Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight,
        )
        const top = Math.min(max, Math.max(480, Math.floor(window.innerHeight * 1.2)))
        window.scrollTo(0, top)
        return window.scrollY
      })
      if (restoredFrom > 200) {
        await card.click()
        await expect(page).toHaveURL(/\/lookbook\/[^/?#]+/)
        await waitForHydratedShell(page)
        await page.goBack()
        await assertPaintedRoute(page, 'Finished sets', standalone)
        await expect
          .poll(async () => page.evaluate(() => window.scrollY))
          .toBeGreaterThan(restoredFrom - 80)
      }
    }

    await assertNoPageErrors(errors)
  })
})

test.describe('PWA route toggling and cache rules', () => {
  test.beforeEach(async ({ page, context, baseURL }, testInfo) => {
    if (isStandaloneProject(testInfo)) {
      await emulateStandalonePwa(page)
    }
    if (staffAuthConfigured() && baseURL) {
      await applyStaffAuth(context, baseURL)
    }
  })

  test('service worker, cache headers, and media Range stay safe', async ({ page, request }) => {
    const sw = await request.get('/sw.js')
    expect(sw.ok()).toBe(true)
    expect(sw.headers()['content-type'] || '').toMatch(/javascript/)
    expect(sw.headers()['cache-control'] || '').toMatch(/no-store|no-cache/)
    const swBody = await sw.text()
    expect(swBody).toContain('leiselrose-pwa-v3')
    expect(swBody).toContain('if (isRangeRequest(request)) return')

    const lookbookApi = await request.get('/api/public/lookbook')
    expect(lookbookApi.ok()).toBe(true)
    expect(lookbookApi.headers()['cache-control'] || '').toMatch(/no-store/)

    const loginPage = await request.get('/login')
    expect(loginPage.ok()).toBe(true)
    expect(loginPage.headers()['cache-control'] || '').toMatch(/private, no-store/)
    expect(loginPage.headers()['vary'] || '').toMatch(/cookie/i)

    const loginFlight = await request.get('/login?_rsc=audit', {
      headers: {
        RSC: '1',
        'Next-Router-Prefetch': '1',
      },
    })
    expect(loginFlight.ok()).toBe(true)
    expect(loginFlight.headers()['content-type'] || '').toMatch(/text\/x-component/)
    expect(loginFlight.headers()['cache-control'] || '').toMatch(/private, no-store/)
    expect((await loginFlight.body()).byteLength).toBeGreaterThan(0)

    const missingPage = await request.get('/this-page-does-not-exist')
    expect(missingPage.status()).toBe(404)
    expect(await missingPage.text()).toContain('Oops, this one chipped')

    const studioDenied = await request.get('/api/studio/activity')
    expect(studioDenied.status()).toBe(401)
    expect(studioDenied.headers()['cache-control'] || '').toMatch(/no-store/)

    const mediaList = await request.get('/api/public/lookbook')
    const payload = (await mediaList.json()) as {
      sets?: Array<{ photos?: Array<{ url?: string; mimeType?: string }> }>
    }
    const mediaUrl = payload.sets
      ?.flatMap((set) => set.photos || [])
      .find((photo) => photo.url)?.url
    if (mediaUrl) {
      const ranged = await request.get(mediaUrl, { headers: { Range: 'bytes=0-1' } })
      expect([200, 206]).toContain(ranged.status())
      if (ranged.status() === 206) {
        expect(ranged.headers()['content-range'] || '').toMatch(/^bytes 0-1\//)
      }
      expect(ranged.headers()['cache-control'] || '').toMatch(/max-age=31536000/)
    }

    await page.goto('/', { waitUntil: 'load' })
    await waitForHydratedShell(page)
    await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return
      await navigator.serviceWorker.ready
    })

    const swState = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return { supported: false }
      const registration = await navigator.serviceWorker.getRegistration()
      const cacheNames = await caches.keys()
      const cachedRequests: string[] = []
      for (const name of cacheNames) {
        const cache = await caches.open(name)
        const keys = await cache.keys()
        cachedRequests.push(...keys.map((entry) => entry.url))
      }
      return {
        supported: true,
        registered: Boolean(registration),
        scriptURL: registration?.active?.scriptURL || registration?.installing?.scriptURL || '',
        cacheNames,
        cachedRequests,
      }
    })

    if (swState.supported && swState.registered) {
      expect(swState.scriptURL).toContain('/sw.js')
      expect(swState.cachedRequests.some((url) => url.includes('/api/'))).toBe(false)
      expect(swState.cachedRequests.some((url) => url.includes('_rsc') || url.includes('text/x-component'))).toBe(
        false,
      )
      expect(
        swState.cachedRequests.some((url) => {
          const path = new URL(url).pathname
          return path === '/lookbook' || path === '/privacy' || path === '/login'
        }),
      ).toBe(false)
      expect(
        swState.cachedRequests.some((url) => new URL(url).pathname === '/' && new URL(url).search === ''),
      ).toBe(true)
    }
  })
})
