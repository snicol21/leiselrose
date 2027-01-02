import { expect, test } from '@playwright/test'
import { APP_BUILD_META_NAME, APP_BUILD_TEST_COOKIE } from '../../src/lib/app-build'

async function waitForServiceWorker(page: import('@playwright/test').Page) {
  await page.waitForFunction(async () => {
    if (!('serviceWorker' in navigator)) return false
    const registration = await navigator.serviceWorker.ready
    return Boolean(registration.active)
  })
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
}

async function readBuildId(page: import('@playwright/test').Page) {
  return page.locator(`meta[name="${APP_BUILD_META_NAME}"]`).getAttribute('content')
}

test.describe('PWA launch document updates', () => {
  test('next launch serves the new build instead of the cached document', async ({
    page,
    context,
    baseURL,
  }) => {
    test.setTimeout(90_000)
    const origin = baseURL || 'http://localhost:3000'
    await context.addCookies([
      { name: APP_BUILD_TEST_COOKIE, value: 'build-old', url: origin },
    ])

    await page.goto('/', { waitUntil: 'load' })
    await waitForServiceWorker(page)
    await page.reload({ waitUntil: 'load' })
    await waitForServiceWorker(page)
    await expect(page.getByRole('heading', { name: /Hand-painted nails/ })).toBeVisible()
    expect(await readBuildId(page)).toBe('build-old')

    await context.addCookies([
      { name: APP_BUILD_TEST_COOKIE, value: 'build-new', url: origin },
    ])
    await page.goto('/', { waitUntil: 'load' })
    await expect(page.getByRole('heading', { name: /Hand-painted nails/ })).toBeVisible()
    expect(await readBuildId(page)).toBe('build-new')
    await expect(page.locator(`meta[name="${APP_BUILD_META_NAME}"]`)).toHaveAttribute(
      'content',
      'build-new',
    )
  })

  test('falls back to the cached launch document and then offline.html', async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000)
    await page.goto('/', { waitUntil: 'load' })
    await waitForServiceWorker(page)
    await page.reload({ waitUntil: 'load' })
    await waitForServiceWorker(page)
    await expect(page.getByRole('heading', { name: /Hand-painted nails/ })).toBeVisible()

    await context.setOffline(true)
    await page.reload({ waitUntil: 'load' })
    await expect(page.getByRole('heading', { name: /Hand-painted nails/ })).toBeVisible()

    await page.evaluate(async () => {
      const keys = await caches.keys()
      for (const key of keys) {
        const cache = await caches.open(key)
        await cache.delete('/')
      }
    })
    await page.reload({ waitUntil: 'load' })
    await expect(page.getByRole('heading', { name: 'You are offline' })).toBeVisible()
    await context.setOffline(false)
  })
})
