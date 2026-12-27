import { expect, test, type Page } from '@playwright/test'

const JUMPS = [
  { label: 'Terms', id: 'terms' },
  { label: 'SMS Policy', id: 'sms' },
  { label: 'Privacy', id: 'privacy' },
] as const

async function emulateStandalone(page: Page) {
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'display-mode', value: 'standalone' }],
  })
}

async function assertLegalInteractive(page: Page) {
  await expect(page.locator('.legal-page')).toBeVisible()
  await expect(page.locator('.site-main.is-route-pending')).toHaveCount(0)
  await expect(page.locator('.route-pending-skeleton')).toHaveCount(0)
  await expect(page.locator('.route-progress.is-visible')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Legal notes' })).toBeVisible()
}

async function assertJumpedTo(page: Page, id: string) {
  await expect
    .poll(async () => page.locator(`#${id}`).evaluate((node) => node.getBoundingClientRect().top))
    .toBeGreaterThan(40)
  await expect
    .poll(async () => page.locator(`#${id}`).evaluate((node) => node.getBoundingClientRect().top))
    .toBeLessThan(220)
  const scrolled = await page.evaluate(() => {
    const root = document.querySelector('[data-scroll-root]')
    if (root instanceof HTMLElement && root.scrollTop > 0) return root.scrollTop
    return window.scrollY
  })
  expect(scrolled).toBeGreaterThan(80)
}

async function exerciseLegalJumps(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.goto('/login', { waitUntil: 'networkidle' })
  await page.goto('/legal', { waitUntil: 'networkidle' })
  await assertLegalInteractive(page)

  for (const jump of JUMPS) {
    await page.locator('.legal-jump').getByRole('link', { name: jump.label, exact: true }).click()
    await page.waitForTimeout(350)
    await expect(page).toHaveURL(new RegExp(`/legal#${jump.id}$`))
    await assertLegalInteractive(page)
    await assertJumpedTo(page, jump.id)
  }

  await page.goBack()
  await expect(page).toHaveURL(/\/login\/?$/)
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  expect(errors).toEqual([])
}

test.describe('legal jump pills', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('tapping Privacy, SMS Policy, and Terms stays interactive and Back returns', async ({
    page,
  }) => {
    await exerciseLegalJumps(page)
  })

  test('standalone PWA media still jumps cleanly and keeps Back intact', async ({ page }) => {
    await emulateStandalone(page)
    await page.goto('/legal', { waitUntil: 'networkidle' })
    const standalone = await page.evaluate(() => window.matchMedia('(display-mode: standalone)').matches)
    expect(standalone).toBe(true)
    await exerciseLegalJumps(page)
  })

  test('incoming /legal hashes scroll to the matching heading', async ({ page }) => {
    await page.goto('/legal#sms', { waitUntil: 'networkidle' })
    await assertLegalInteractive(page)
    await assertJumpedTo(page, 'sms')
  })
})
