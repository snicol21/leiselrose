import { expect, test, type Page } from '@playwright/test'
import {
  applyStaffAuth,
  emulateStandalonePwa,
  isStandaloneProject,
  staffAuthConfigured,
  waitForHydratedShell,
} from './pwa-harness'

type NavMetrics = {
  height: number
  y: number
  bottom: number
  paddingBottom: string
}

async function pinNonZeroSafeAreaBottom(page: Page) {
  await page.addStyleTag({
    content: ':root { --safe-area-bottom: 34px !important; }',
  })
}

async function readStudioNavMetrics(page: Page): Promise<NavMetrics> {
  return page.locator('.studio-nav').evaluate((nav) => {
    const box = nav.getBoundingClientRect()
    return {
      height: box.height,
      y: box.y,
      bottom: box.bottom,
      paddingBottom: getComputedStyle(nav).paddingBottom,
    }
  })
}

function expectSameNavMetrics(actual: NavMetrics, expected: NavMetrics, label: string) {
  expect(actual.height, `${label} height`).toBeCloseTo(expected.height, 1)
  expect(actual.y, `${label} y`).toBeCloseTo(expected.y, 1)
  expect(actual.bottom, `${label} bottom`).toBeCloseTo(expected.bottom, 1)
  expect(actual.paddingBottom, `${label} paddingBottom`).toBe(expected.paddingBottom)
}

async function assertStudioNavStableThroughMore(page: Page) {
  await page.goto('/studio', { waitUntil: 'load' })
  await waitForHydratedShell(page)
  await expect(page.locator('.studio-nav')).toBeVisible()
  await expect(page.locator('.studio-nav-links-mobile')).toBeVisible()

  const before = await readStudioNavMetrics(page)
  await page.getByRole('button', { name: 'More' }).click()
  await expect(page.locator('.studio-more-sheet')).toBeVisible()
  await expect(page.locator('html.is-overlay-open')).toHaveCount(1)
  const during = await readStudioNavMetrics(page)
  expectSameNavMetrics(during, before, 'More open')

  await page.getByRole('button', { name: 'Dismiss more menu' }).click()
  await expect(page.locator('.studio-more')).toHaveCount(0)
  await expect(page.locator('html.is-overlay-open')).toHaveCount(0)
  const after = await readStudioNavMetrics(page)
  expectSameNavMetrics(after, before, 'More closed')
}

test.describe('Studio More bottom nav stability', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    if (isStandaloneProject(testInfo)) {
      await emulateStandalonePwa(page)
    }
  })

  test('keeps Studio bottom nav geometry while More opens and closes', async ({
    page,
    context,
    baseURL,
  }) => {
    test.skip(!staffAuthConfigured(), 'Set VERIFY_PWA_STORAGE_STATE or VERIFY_PWA_STAFF_COOKIE')
    if (baseURL) await applyStaffAuth(context, baseURL)
    await assertStudioNavStableThroughMore(page)
  })

  test('keeps Studio bottom nav geometry with a non-zero safe-area inset', async ({
    page,
    context,
    baseURL,
  }) => {
    test.skip(!staffAuthConfigured(), 'Set VERIFY_PWA_STORAGE_STATE or VERIFY_PWA_STAFF_COOKIE')
    if (baseURL) await applyStaffAuth(context, baseURL)
    await page.goto('/studio', { waitUntil: 'load' })
    await waitForHydratedShell(page)
    await pinNonZeroSafeAreaBottom(page)
    await expect(page.locator('.studio-nav')).toBeVisible()

    const before = await readStudioNavMetrics(page)
    expect(Number.parseFloat(before.paddingBottom)).toBeGreaterThanOrEqual(34)

    await page.getByRole('button', { name: 'More' }).click()
    await expect(page.locator('.studio-more-sheet')).toBeVisible()
    const during = await readStudioNavMetrics(page)
    expectSameNavMetrics(during, before, 'More open with inset')

    await page.getByRole('button', { name: 'Dismiss more menu' }).click()
    await expect(page.locator('.studio-more')).toHaveCount(0)
    const after = await readStudioNavMetrics(page)
    expectSameNavMetrics(after, before, 'More closed with inset')
  })
})
