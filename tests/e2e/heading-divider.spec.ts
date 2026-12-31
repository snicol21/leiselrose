import { expect, test, type Page } from '@playwright/test'

async function dividerOrder(page: Page) {
  return page.locator('.rose-vine-divider:not(.rose-vine-placeholder)').evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('data-divider')),
  )
}

function expectedOrder(count: number) {
  return Array.from({ length: count }, (_, index) => (index % 2 === 0 ? 'vine' : 'alt'))
}

test.describe('heading divider alternation', () => {
  for (const pathName of ['/', '/about'] as const) {
    test(`alternates vine and swash on ${pathName}`, async ({ page }) => {
      await page.goto(pathName)
      await expect(page.locator('.rose-vine-divider:not(.rose-vine-placeholder)').first()).toBeVisible()
      const order = await dividerOrder(page)
      expect(order.length).toBeGreaterThanOrEqual(2)
      expect(order).toEqual(expectedOrder(order.length))
    })
  }

  for (const pathName of ['/privacy', '/sms-policy', '/terms'] as const) {
    test(`keeps the first divider as the vine on ${pathName}`, async ({ page }) => {
      await page.goto(pathName)
      const order = await dividerOrder(page)
      expect(order.length).toBeGreaterThanOrEqual(1)
      expect(order[0]).toBe('vine')
      expect(order).toEqual(expectedOrder(order.length))
    })
  }

  for (const pathName of ['/lookbook', '/login'] as const) {
    test(`keeps the first divider as the vine on ${pathName}`, async ({ page }) => {
      await page.goto(pathName)
      const order = await dividerOrder(page)
      expect(order.length).toBeGreaterThanOrEqual(1)
      expect(order[0]).toBe('vine')
      expect(order).toEqual(expectedOrder(order.length))
    })
  }
})
