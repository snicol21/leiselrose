import { test } from '@playwright/test'
import {
  PUBLIC_ROUTES,
  applyStaffAuth,
  assertLegalJumps,
  assertLookbookCardsPainted,
  assertNoHorizontalOverflow,
  assertNoPageErrors,
  assertNoStuckRouteChrome,
  assertPhonePwaShell,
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
  test.beforeEach(async ({ page, context, baseURL }, testInfo) => {
    if (isStandaloneProject(testInfo)) {
      await emulateStandalonePwa(page)
    }
    if (staffAuthConfigured() && baseURL) {
      await applyStaffAuth(context, baseURL)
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

      if (route === '/lookbook') {
        await assertLookbookCardsPainted(page)
      }

      await captureRouteScreenshot(page, testInfo, route, 'before-scroll')

      await scrollInnerRoot(page)
      await assertNoHorizontalOverflow(page)
      await assertNoStuckRouteChrome(page)
      await captureRouteScreenshot(page, testInfo, route, 'after-scroll')

      if (route === '/legal') {
        await page.locator('.site-scroll[data-scroll-root]').evaluate((node) => {
          if (node instanceof HTMLElement) node.scrollTop = 0
        })
        await assertLegalJumps(page, testInfo)
      }

      await assertNoPageErrors(errors)
    })
  }

  test('studio /studio shell when staff auth is provided', async ({ page }, testInfo) => {
    test.skip(!staffAuthConfigured(), 'Set VERIFY_PWA_STORAGE_STATE or VERIFY_PWA_STAFF_COOKIE')
    const errors = attachPageErrorCollector(page)
    const standalone = isStandaloneProject(testInfo)

    await page.goto('/studio', { waitUntil: 'load' })
    await waitForHydratedShell(page)
    await assertPhonePwaShell(page, standalone)
    await assertNoStuckRouteChrome(page)
    await assertWordmarkArtwork(page)
    await assertNoHorizontalOverflow(page)
    await captureRouteScreenshot(page, testInfo, '/studio', 'before-scroll')
    await scrollInnerRoot(page)
    await captureRouteScreenshot(page, testInfo, '/studio', 'after-scroll')
    await assertNoPageErrors(errors)
  })

  test('studio /studio/sets rows when staff auth is provided', async ({ page }, testInfo) => {
    test.skip(!staffAuthConfigured(), 'Set VERIFY_PWA_STORAGE_STATE or VERIFY_PWA_STAFF_COOKIE')
    const errors = attachPageErrorCollector(page)
    const standalone = isStandaloneProject(testInfo)

    await page.goto('/studio/sets', { waitUntil: 'load' })
    await waitForHydratedShell(page)
    await assertPhonePwaShell(page, standalone)
    await assertNoStuckRouteChrome(page)
    await assertWordmarkArtwork(page)
    await assertNoHorizontalOverflow(page)
    await assertStudioSetRowsPainted(page)
    await captureRouteScreenshot(page, testInfo, '/studio/sets', 'before-scroll')
    await scrollInnerRoot(page)
    await captureRouteScreenshot(page, testInfo, '/studio/sets', 'after-scroll')
    await assertNoPageErrors(errors)
  })
})
