import { expect, test, type Locator, type Page } from '@playwright/test'

const JUMPS = [
  { label: 'Terms', id: 'terms' },
  { label: 'SMS Policy', id: 'sms' },
  { label: 'Privacy', id: 'privacy' },
] as const

async function assertStandalonePwaShell(page: Page) {
  const shell = await page.evaluate(() => {
    const root = document.querySelector('[data-scroll-root]')
    return {
      pwaShell: window.matchMedia('(max-width: 768px), (display-mode: standalone)').matches,
      standaloneRule: window.matchMedia('(display-mode: standalone)').media,
      overflowY: root instanceof HTMLElement ? getComputedStyle(root).overflowY : '',
      htmlOverflow: getComputedStyle(document.documentElement).overflowY,
    }
  })
  expect(shell.pwaShell).toBe(true)
  expect(shell.standaloneRule).toContain('display-mode: standalone')
  expect(shell.overflowY === 'auto' || shell.overflowY === 'scroll').toBe(true)
  expect(shell.htmlOverflow).toBe('hidden')
}

async function assertNoLoadingSkeleton(page: Page) {
  await expect(page.locator('.site-main.is-route-pending')).toHaveCount(0)
  await expect(page.locator('.route-pending-skeleton')).toHaveCount(0)
  await expect(page.locator('.skeleton-screen')).toHaveCount(0)
  await expect(page.locator('.route-progress.is-visible')).toHaveCount(0)
}

async function assertLegalInteractive(page: Page) {
  await expect(page.locator('.legal-page')).toBeVisible()
  await assertNoLoadingSkeleton(page)
  await expect(page.getByRole('heading', { name: 'Legal notes' })).toBeVisible()
}

async function assertJumpedTo(page: Page, id: string) {
  await expect
    .poll(async () => page.locator(`#${id}`).evaluate((node) => node.getBoundingClientRect().top))
    .toBeGreaterThan(40)
  await expect
    .poll(async () => page.locator(`#${id}`).evaluate((node) => node.getBoundingClientRect().top))
    .toBeLessThan(260)
  const scrolled = await page.evaluate(() => {
    const root = document.querySelector('[data-scroll-root]')
    if (root instanceof HTMLElement && root.scrollTop > 0) return root.scrollTop
    return window.scrollY
  })
  expect(scrolled).toBeGreaterThan(80)
  const phoneShell = await page.evaluate(() =>
    window.matchMedia('(max-width: 768px), (display-mode: standalone)').matches,
  )
  if (!phoneShell) return
  const headingTop = await page.locator(`#${id}`).evaluate((node) => node.getBoundingClientRect().top)
  const headerBottom = await page.locator('.site-header').evaluate((node) => node.getBoundingClientRect().bottom)
  expect(headingTop).toBeGreaterThanOrEqual(headerBottom)
  await expect(page.locator('.back-breadcrumb-bar')).toHaveCount(0)
  await expect
    .poll(async () =>
      page.evaluate((sectionId) => {
        const heading = document.getElementById(sectionId)
        const header = document.querySelector('.site-header')
        const section = heading?.closest('.legal-section')
        const previous = section?.previousElementSibling
        const last = previous?.lastElementChild ?? previous
        const headerBox = header?.getBoundingClientRect()
        if (!headerBox || !last) return false
        const range = document.createRange()
        range.selectNodeContents(last)
        const rects = [...range.getClientRects()]
        const lastBox = rects[rects.length - 1] ?? last.getBoundingClientRect()
        const overlaps =
          lastBox.bottom > headerBox.top &&
          lastBox.top < headerBox.bottom &&
          lastBox.right > headerBox.left &&
          lastBox.left < headerBox.right
        return !overlaps && lastBox.top >= headerBox.bottom
      }, id),
    )
    .toBe(true)
}

async function tapAndAssertJump(page: Page, locator: Locator, id: string) {
  await locator.click()
  await assertNoLoadingSkeleton(page)
  await expect(page).toHaveURL(new RegExp(`/legal#${id}$`))
  await assertLegalInteractive(page)
  await assertJumpedTo(page, id)
  await page.waitForTimeout(250)
  await assertNoLoadingSkeleton(page)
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
    await tapAndAssertJump(
      page,
      page.locator('.legal-jump').getByRole('link', { name: jump.label, exact: true }),
      jump.id,
    )
  }

  for (const jump of JUMPS) {
    await tapAndAssertJump(
      page,
      page.locator('.site-footer-legal-nav').getByRole('link', { name: jump.label, exact: true }),
      jump.id,
    )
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
    await page.goto('/legal', { waitUntil: 'networkidle' })
    await assertStandalonePwaShell(page)
    await exerciseLegalJumps(page)
    await assertStandalonePwaShell(page)
  })

  test('incoming /legal hashes scroll to the matching heading', async ({ page }) => {
    await page.goto('/legal#sms', { waitUntil: 'networkidle' })
    await assertLegalInteractive(page)
    await assertJumpedTo(page, 'sms')
  })
})
