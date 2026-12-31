import { expect, test } from '@playwright/test'
import {
  PUBLIC_ROUTES,
  applyStaffAuth,
  assertLegalJumps,
  assertLookbookCardsPainted,
  assertNoHorizontalOverflow,
  assertNoPageErrors,
  assertNoStuckRouteChrome,
  assertPhonePwaShell,
  assertPublicFloatingChrome,
  assertStudioFloatingChromeClearOfNav,
  assertStudioSetRowsPainted,
  assertWordmarkArtwork,
  attachPageErrorCollector,
  captureRouteScreenshot,
  emulateStandalonePwa,
  isStandaloneProject,
  scrollInnerRoot,
  staffAuthConfigured,
  waitForHydratedShell,
} from './pwa-harness'

test.describe('PWA visual harness', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    if (isStandaloneProject(testInfo)) {
      await emulateStandalonePwa(page)
    }
  })

  for (const route of PUBLIC_ROUTES) {
    test(`public ${route} shell, paint, and scroll`, async ({ page }, testInfo) => {
      const errors = attachPageErrorCollector(page)
      const standalone = isStandaloneProject(testInfo)

      await page.goto(route, { waitUntil: 'load' })
      await waitForHydratedShell(page)
      await assertPhonePwaShell(page, standalone)
      await assertNoStuckRouteChrome(page)
      await assertWordmarkArtwork(page)
      await assertNoHorizontalOverflow(page)
      await assertPublicFloatingChrome(page, route)

      if (route === '/lookbook') {
        await assertLookbookCardsPainted(page)
      }

      await captureRouteScreenshot(page, testInfo, route, 'before-scroll')

      await scrollInnerRoot(page)
      await page.waitForTimeout(280)
      await assertNoHorizontalOverflow(page)
      await assertNoStuckRouteChrome(page)
      await assertPublicFloatingChrome(page, route)
      await captureRouteScreenshot(page, testInfo, route, 'after-scroll')

      if (route === '/privacy') {
        await page.evaluate(() => {
          window.scrollTo(0, 0)
        })
        await assertLegalJumps(page, testInfo)
      }

      await assertNoPageErrors(errors)
    })
  }

  test('floating back falls back from a direct lookbook visit to home', async ({ page }, testInfo) => {
    const errors = attachPageErrorCollector(page)
    const standalone = isStandaloneProject(testInfo)

    await page.goto('/lookbook', { waitUntil: 'load' })
    await waitForHydratedShell(page)
    await assertPhonePwaShell(page, standalone)
    await assertPublicFloatingChrome(page, '/lookbook')
    if (!standalone) {
      await expect(page.getByRole('button', { name: 'Go back' })).toBeHidden()
      await assertNoPageErrors(errors)
      return
    }
    await page.getByRole('button', { name: 'Go back' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { name: /Hand-painted nails/ })).toBeVisible()
    await expect(page.locator('.floating-back')).toHaveCount(0)
    await captureRouteScreenshot(page, testInfo, '/lookbook', 'floating-back-return')
    await assertNoPageErrors(errors)
  })

  test('studio tabs show the floating back button when staff auth is provided', async ({
    page,
    context,
    baseURL,
  }, testInfo) => {
    test.skip(!staffAuthConfigured(), 'Set VERIFY_PWA_STORAGE_STATE or VERIFY_PWA_STAFF_COOKIE')
    if (baseURL) await applyStaffAuth(context, baseURL)
    const errors = attachPageErrorCollector(page)
    const standalone = isStandaloneProject(testInfo)
    const studioTabs = [
      '/studio',
      '/studio/sets',
      '/studio/clients',
      '/studio/appointments',
      '/studio/activity',
      '/studio/admins',
      '/studio/sms',
    ] as const

    for (const route of studioTabs) {
      await page.goto(route, { waitUntil: 'load' })
      await waitForHydratedShell(page)
      await assertPhonePwaShell(page, standalone)
      await assertStudioFloatingChromeClearOfNav(page)
    }

    await assertNoPageErrors(errors)
  })

  test('floating back falls back from a direct studio visit to home', async ({
    page,
    context,
    baseURL,
  }, testInfo) => {
    test.skip(!staffAuthConfigured(), 'Set VERIFY_PWA_STORAGE_STATE or VERIFY_PWA_STAFF_COOKIE')
    if (baseURL) await applyStaffAuth(context, baseURL)
    const errors = attachPageErrorCollector(page)
    const standalone = isStandaloneProject(testInfo)

    await page.goto('/studio', { waitUntil: 'load' })
    await waitForHydratedShell(page)
    await assertPhonePwaShell(page, standalone)
    await assertStudioFloatingChromeClearOfNav(page)
    if (!standalone) {
      await expect(page.getByRole('button', { name: 'Go back' })).toBeHidden()
      await assertNoPageErrors(errors)
      return
    }
    await page.getByRole('button', { name: 'Go back' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('.floating-back')).toHaveCount(0)
    await assertNoPageErrors(errors)
  })

  test('studio /studio shell when staff auth is provided', async ({ page, context, baseURL }, testInfo) => {
    test.skip(!staffAuthConfigured(), 'Set VERIFY_PWA_STORAGE_STATE or VERIFY_PWA_STAFF_COOKIE')
    if (baseURL) await applyStaffAuth(context, baseURL)
    const errors = attachPageErrorCollector(page)
    const standalone = isStandaloneProject(testInfo)

    await page.goto('/studio', { waitUntil: 'load' })
    await waitForHydratedShell(page)
    await assertPhonePwaShell(page, standalone)
    await assertNoStuckRouteChrome(page)
    await assertWordmarkArtwork(page)
    await assertNoHorizontalOverflow(page)
    await expect(page.locator('.studio-shell')).toBeVisible()
    await expect(page.locator('.studio-nav')).toBeVisible()
    await expect(page.locator('.studio-nav-links-mobile')).toBeVisible()
    await assertStudioFloatingChromeClearOfNav(page)
    await captureRouteScreenshot(page, testInfo, '/studio', 'before-scroll')
    await scrollInnerRoot(page)
    await assertStudioFloatingChromeClearOfNav(page)
    await captureRouteScreenshot(page, testInfo, '/studio', 'after-scroll')
    await assertNoPageErrors(errors)
  })

  test('studio /studio/sets rows when staff auth is provided', async ({ page, context, baseURL }, testInfo) => {
    test.skip(!staffAuthConfigured(), 'Set VERIFY_PWA_STORAGE_STATE or VERIFY_PWA_STAFF_COOKIE')
    if (baseURL) await applyStaffAuth(context, baseURL)
    const errors = attachPageErrorCollector(page)
    const standalone = isStandaloneProject(testInfo)

    await page.goto('/studio/sets', { waitUntil: 'load' })
    await waitForHydratedShell(page)
    await assertPhonePwaShell(page, standalone)
    await assertNoStuckRouteChrome(page)
    await assertWordmarkArtwork(page)
    await assertNoHorizontalOverflow(page)
    await assertStudioSetRowsPainted(page)
    await expect(page.locator('#set-search')).toBeVisible()
    await assertStudioFloatingChromeClearOfNav(page)
    await expect(page.getByRole('group', { name: 'Sort sets' })).toBeVisible()
    const searchBox = await page.locator('#set-search').boundingBox()
    const sortBox = await page.getByRole('group', { name: 'Sort sets' }).boundingBox()
    expect(searchBox && sortBox).toBeTruthy()
    if (!searchBox || !sortBox) throw new Error('Expected search and sort boxes')
    expect(sortBox.y).toBeGreaterThan(searchBox.y)
    await captureRouteScreenshot(page, testInfo, '/studio/sets', 'before-scroll')
    await scrollInnerRoot(page)
    await captureRouteScreenshot(page, testInfo, '/studio/sets', 'after-scroll')
    await assertNoPageErrors(errors)
  })
})
