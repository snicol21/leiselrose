import { expect, test } from '@playwright/test'
import { INTEGRATION_STAFF_STORAGE_FILE } from '../../src/lib/integration-fixtures'
import { emulateStandalonePwa } from '../pwa/pwa-harness'

test.use({ storageState: INTEGRATION_STAFF_STORAGE_FILE })

test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.project.name === 'studio-webkit-standalone') {
    await emulateStandalonePwa(page)
  }
})

test('studio home shows the staff shell and studio nav', async ({ page }, testInfo) => {
  await page.goto('/studio', { waitUntil: 'load' })
  await expect(page.locator('.studio-shell')).toBeVisible()
  await expect(page.getByText('Studio admin')).toBeVisible()
  await expect(page.locator('.studio-nav')).toBeVisible()
  if (testInfo.project.name !== 'studio-chromium-desktop') {
    await expect(page.locator('.studio-nav-links-mobile')).toBeVisible()
  }
})

test('studio sets shows the two-row search header', async ({ page }) => {
  await page.goto('/studio/sets', { waitUntil: 'load' })
  await expect(page.getByRole('heading', { name: 'All sets' })).toBeVisible()
  await expect(page.locator('#set-search')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Sort sets' })).toBeVisible()
  const searchBox = await page.locator('#set-search').boundingBox()
  const sortBox = await page.getByRole('group', { name: 'Sort sets' }).boundingBox()
  expect(searchBox && sortBox).toBeTruthy()
  if (!searchBox || !sortBox) throw new Error('Expected search and sort boxes')
  expect(sortBox.y).toBeGreaterThan(searchBox.y)
})

test('studio clients lists the seeded test client', async ({ page }) => {
  await page.goto('/studio/clients', { waitUntil: 'load' })
  await expect(page.getByRole('heading', { name: 'Clients & invites' })).toBeVisible()
  await expect(page.locator('.client-list')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Test Client', exact: true })).toBeVisible()
})

test('studio appointments lists the seeded booking', async ({ page }) => {
  await page.goto('/studio/appointments', { waitUntil: 'load' })
  await expect(page.getByRole('heading', { name: 'Appointments' })).toBeVisible()
  await expect(page.getByText('ITEST Gel-X refresh')).toBeVisible()
})
