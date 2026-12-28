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
  top: number
  bottom: number
  paddingBottom: string
}

type RootInlineStyles = {
  bodyStyle: string
  htmlStyle: string
  bodyPosition: string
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
      top: box.top,
      bottom: box.bottom,
      paddingBottom: getComputedStyle(nav).paddingBottom,
    }
  })
}

async function readRootInlineStyles(page: Page): Promise<RootInlineStyles> {
  return page.evaluate(() => ({
    bodyStyle: document.body.getAttribute('style') || '',
    htmlStyle: document.documentElement.getAttribute('style') || '',
    bodyPosition: document.body.style.position,
  }))
}

function expectSameNavMetrics(actual: NavMetrics, expected: NavMetrics, label: string) {
  expect(actual.height, `${label} height`).toBeCloseTo(expected.height, 1)
  expect(actual.top, `${label} top`).toBeCloseTo(expected.top, 1)
  expect(actual.bottom, `${label} bottom`).toBeCloseTo(expected.bottom, 1)
  expect(actual.paddingBottom, `${label} paddingBottom`).toBe(expected.paddingBottom)
}

function expectUnlockedRoot(styles: RootInlineStyles, baseline: RootInlineStyles, label: string) {
  expect(styles.bodyPosition, `${label} body position`).not.toBe('fixed')
  expect(styles.bodyStyle, `${label} body style`).toBe(baseline.bodyStyle)
  expect(styles.htmlStyle, `${label} html style`).toBe(baseline.htmlStyle)
}

async function openStudioMore(page: Page) {
  await page.goto('/studio', { waitUntil: 'load' })
  await waitForHydratedShell(page)
  await expect(page.locator('.studio-nav')).toBeVisible()
  await expect(page.locator('.studio-nav-links-mobile')).toBeVisible()
  await page.waitForFunction(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--safe-area-bottom').trim().endsWith('px'),
  )
}

async function assertStudioNavStableThroughMore(page: Page) {
  await openStudioMore(page)

  const before = await readStudioNavMetrics(page)
  const baselineStyles = await readRootInlineStyles(page)
  expect(baselineStyles.bodyPosition, 'body starts unlocked').not.toBe('fixed')

  await page.getByRole('button', { name: 'More' }).click()
  await expect(page.locator('.studio-more-sheet')).toBeVisible()
  await expect(page.locator('html.is-overlay-open')).toHaveCount(0)
  const during = await readStudioNavMetrics(page)
  expectSameNavMetrics(during, before, 'More open')
  expectUnlockedRoot(await readRootInlineStyles(page), baselineStyles, 'More open')

  await page.getByRole('button', { name: 'Dismiss more menu' }).click()
  await expect(page.locator('.studio-more')).toHaveCount(0)
  await expect(page.locator('html.is-overlay-open')).toHaveCount(0)
  const after = await readStudioNavMetrics(page)
  expectSameNavMetrics(after, before, 'More closed')
  expectUnlockedRoot(await readRootInlineStyles(page), baselineStyles, 'More closed')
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
    await openStudioMore(page)
    await pinNonZeroSafeAreaBottom(page)
    await expect(page.locator('.studio-nav')).toBeVisible()

    const before = await readStudioNavMetrics(page)
    const baselineStyles = await readRootInlineStyles(page)
    expect(Number.parseFloat(before.paddingBottom)).toBeGreaterThanOrEqual(34)

    await page.getByRole('button', { name: 'More' }).click()
    await expect(page.locator('.studio-more-sheet')).toBeVisible()
    await expect(page.locator('html.is-overlay-open')).toHaveCount(0)
    const during = await readStudioNavMetrics(page)
    expectSameNavMetrics(during, before, 'More open with inset')
    expectUnlockedRoot(await readRootInlineStyles(page), baselineStyles, 'More open with inset')

    await page.getByRole('button', { name: 'Dismiss more menu' }).click()
    await expect(page.locator('.studio-more')).toHaveCount(0)
    const after = await readStudioNavMetrics(page)
    expectSameNavMetrics(after, before, 'More closed with inset')
    expectUnlockedRoot(await readRootInlineStyles(page), baselineStyles, 'More closed with inset')
  })

  test('closes More from the backdrop and from Escape without locking body scroll', async ({
    page,
    context,
    baseURL,
  }) => {
    test.skip(!staffAuthConfigured(), 'Set VERIFY_PWA_STORAGE_STATE or VERIFY_PWA_STAFF_COOKIE')
    if (baseURL) await applyStaffAuth(context, baseURL)
    await openStudioMore(page)

    const baselineStyles = await readRootInlineStyles(page)

    await page.getByRole('button', { name: 'More' }).click()
    await expect(page.locator('.studio-more-sheet')).toBeVisible()
    expectUnlockedRoot(await readRootInlineStyles(page), baselineStyles, 'More open before backdrop')
    await page.getByRole('button', { name: 'Dismiss more menu' }).click()
    await expect(page.locator('.studio-more')).toHaveCount(0)
    expectUnlockedRoot(await readRootInlineStyles(page), baselineStyles, 'More closed from backdrop')

    await page.getByRole('button', { name: 'More' }).click()
    await expect(page.locator('.studio-more-sheet')).toBeVisible()
    expectUnlockedRoot(await readRootInlineStyles(page), baselineStyles, 'More open before Escape')
    await page.keyboard.press('Escape')
    await expect(page.locator('.studio-more')).toHaveCount(0)
    await expect(page.locator('html.is-overlay-open')).toHaveCount(0)
    expectUnlockedRoot(await readRootInlineStyles(page), baselineStyles, 'More closed from Escape')
  })
})
