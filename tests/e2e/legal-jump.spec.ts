import { expect, test, type Page } from '@playwright/test'

const JUMPS = [
  { label: 'Terms', path: '/terms', heading: 'Terms and photo permission' },
  { label: 'SMS policy', path: '/sms-policy', heading: 'SMS policy' },
  { label: 'Privacy', path: '/privacy', heading: 'Privacy policy' },
] as const

async function assertStandalonePwaShell(page: Page) {
  const shell = await page.evaluate(() => {
    const html = document.documentElement
    return {
      pwaShell: window.matchMedia('(max-width: 768px), (display-mode: standalone)').matches,
      standaloneRule: window.matchMedia('(display-mode: standalone)').media,
      htmlOverflowY: getComputedStyle(html).overflowY,
      htmlOverflow: getComputedStyle(html).overflow,
    }
  })
  expect(shell.pwaShell).toBe(true)
  expect(shell.standaloneRule).toContain('display-mode: standalone')
  expect(shell.htmlOverflow).not.toBe('hidden')
  expect(shell.htmlOverflowY === 'auto' || shell.htmlOverflowY === 'scroll' || shell.htmlOverflowY === 'visible').toBe(
    true,
  )
}

async function assertNoLoadingSkeleton(page: Page) {
  await expect(page.locator('.site-main.is-route-pending')).toHaveCount(0)
  await expect(page.locator('.route-pending-skeleton')).toHaveCount(0)
  await expect(page.locator('.skeleton-screen')).toHaveCount(0)
  await expect(page.locator('.route-progress.is-visible')).toHaveCount(0)
}

async function assertPolicyPage(page: Page, heading: string) {
  await expect(page.locator('.legal-page')).toBeVisible()
  await assertNoLoadingSkeleton(page)
  await expect(page.getByRole('heading', { name: heading })).toBeVisible()
}

async function exerciseLegalJumps(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.goto('/login', { waitUntil: 'networkidle' })
  await page.goto('/privacy', { waitUntil: 'networkidle' })
  await assertPolicyPage(page, 'Privacy policy')

  for (const jump of JUMPS) {
    await page.locator('.legal-jump').getByRole('link', { name: jump.label, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${jump.path}$`))
    await assertPolicyPage(page, jump.heading)
  }

  for (const jump of JUMPS) {
    await page.locator('.site-footer-legal-nav').getByRole('link', { name: jump.label, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${jump.path}$`))
    await assertPolicyPage(page, jump.heading)
  }

  await page.goBack()
  await expect(page.getByRole('heading', { name: JUMPS[1].heading })).toBeVisible()
  expect(errors).toEqual([])
}

test.describe('legal policy pages', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('tapping Privacy, SMS policy, and Terms stays interactive and Back returns', async ({
    page,
  }) => {
    await exerciseLegalJumps(page)
  })

  test('standalone PWA media still jumps cleanly and keeps Back intact', async ({ page }) => {
    await page.goto('/privacy', { waitUntil: 'networkidle' })
    await assertStandalonePwaShell(page)
    await exerciseLegalJumps(page)
    await assertStandalonePwaShell(page)
  })

  test('legacy /legal hashes land on the matching policy page', async ({ page }) => {
    await page.goto('/legal#sms', { waitUntil: 'networkidle' })
    await expect(page).toHaveURL(/\/sms-policy$/)
    await assertPolicyPage(page, 'SMS policy')
  })
})
