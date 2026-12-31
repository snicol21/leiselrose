import { mkdirSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import {
  artifactDir,
  assertNoPageErrors,
  assertNoStuckRouteChrome,
  captureRouteScreenshot,
  waitForHydratedShell,
} from './pwa-harness'

const DESKTOP_VIEWPORT = { width: 1440, height: 900 } as const
const DESKTOP_ROUTES = ['/', '/lookbook', '/login', '/privacy'] as const
const WORDMARK_PATH = '/brand/leisel-rose-wordmark.png'

function attachConsoleAndPageErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => {
    errors.push(error.message)
  })
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  return errors
}

async function assertDesktopViewport(page: Page) {
  const size = page.viewportSize()
  expect(size?.width).toBe(DESKTOP_VIEWPORT.width)
  expect(size?.height).toBe(DESKTOP_VIEWPORT.height)
  expect(await page.evaluate(() => window.innerWidth)).toBe(DESKTOP_VIEWPORT.width)
}

async function assertNoDesktopOverflow(page: Page) {
  const report = await page.evaluate(() => {
    const doc = document.documentElement
    return {
      scrollWidth: Math.max(doc.scrollWidth, document.body.scrollWidth),
      innerWidth: window.innerWidth,
    }
  })
  expect(report.innerWidth).toBe(DESKTOP_VIEWPORT.width)
  expect(report.scrollWidth, 'desktop horizontal overflow').toBeLessThanOrEqual(report.innerWidth)
}

async function assertHeroWordmarkVisible(page: Page) {
  const response = await page.request.get(WORDMARK_PATH)
  expect(response.ok(), `${WORDMARK_PATH} should return 200`).toBe(true)

  const emblem = page.locator('.hero-emblem')
  await expect(emblem).toBeVisible()

  const artwork = await emblem.evaluate((node) => {
    const img = node.querySelector('img.lr-logo-img, img[src*="leisel-rose-wordmark"]')
    const canvas = node.querySelector('canvas.lr-logo-stage')
    const imgVisible =
      img instanceof HTMLImageElement &&
      img.naturalWidth > 0 &&
      getComputedStyle(img).opacity !== '0' &&
      getComputedStyle(img).visibility !== 'hidden' &&
      img.getBoundingClientRect().width > 0
    const canvasVisible =
      canvas instanceof HTMLCanvasElement &&
      getComputedStyle(canvas).visibility !== 'hidden' &&
      canvas.getBoundingClientRect().width > 0
    return { imgVisible, canvasVisible, imgWidth: img instanceof HTMLImageElement ? img.naturalWidth : 0 }
  })

  expect(
    artwork.imgVisible || artwork.canvasVisible,
    'home hero wordmark is visible as the static image or calligraphy canvas',
  ).toBe(true)
}

async function assertLookbookMediaHealth(page: Page) {
  await expect(page.getByRole('heading', { name: 'Finished sets' })).toBeVisible()
  const cards = page.locator('.lookbook-grid .card')
  await expect(cards.first()).toBeVisible()

  const videos = page.locator('.lookbook-grid video')
  const videoCount = await videos.count()
  expect(videoCount, 'lookbook has muted inline videos').toBeGreaterThan(0)

  const sample = Math.min(videoCount, 4)
  for (let index = 0; index < sample; index += 1) {
    const video = videos.nth(index)
    await video.scrollIntoViewIfNeeded()
    const health = await video.evaluate((node) => {
      const media = node as HTMLVideoElement
      return {
        muted: media.muted || media.defaultMuted || media.hasAttribute('muted'),
        playsInline:
          media.playsInline || media.hasAttribute('playsinline') || media.hasAttribute('playsInline'),
        autoplay: media.autoplay || media.hasAttribute('autoplay'),
        poster: media.getAttribute('poster') || media.poster || '',
        width: media.getBoundingClientRect().width,
        height: media.getBoundingClientRect().height,
      }
    })
    expect(health.muted, `lookbook video ${index + 1} muted`).toBe(true)
    expect(health.playsInline, `lookbook video ${index + 1} playsInline`).toBe(true)
    expect(health.autoplay, `lookbook video ${index + 1} autoplay`).toBe(true)
    expect(health.poster, `lookbook video ${index + 1} poster`).not.toBe('')
    expect(health.width, `lookbook video ${index + 1} width`).toBeGreaterThan(0)
    expect(health.height, `lookbook video ${index + 1} height`).toBeGreaterThan(0)

    await expect
      .poll(
        async () =>
          video.evaluate((node) => {
            const media = node as HTMLVideoElement
            return !media.paused && media.readyState >= 2
          }),
        { timeout: 12_000 },
      )
      .toBe(true)
  }

  const images = page.locator('.lookbook-grid img')
  const imageCount = await images.count()
  for (let index = 0; index < Math.min(imageCount, 4); index += 1) {
    const image = images.nth(index)
    const decoded = await image.evaluate((node) => {
      const img = node as HTMLImageElement
      return img.complete && img.naturalWidth > 0
    })
    expect(decoded, `lookbook image ${index + 1} decoded`).toBe(true)
  }
}

test.describe('desktop Chromium viewport', () => {
  for (const route of DESKTOP_ROUTES) {
    test(`public ${route} at 1440x900`, async ({ page }, testInfo) => {
      const errors = attachConsoleAndPageErrors(page)

      await page.goto(route, { waitUntil: 'load' })
      await waitForHydratedShell(page)
      await assertDesktopViewport(page)
      await assertNoStuckRouteChrome(page)
      await assertNoDesktopOverflow(page)

      if (route === '/') {
        await expect(page.getByRole('heading', { name: /Hand-painted nails/ })).toBeVisible()
        await assertHeroWordmarkVisible(page)
      }

      if (route === '/lookbook') {
        await assertLookbookMediaHealth(page)
      }

      if (route === '/login') {
        await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
        await expect(page.locator('#phone')).toBeVisible()
        await expect(page.locator(`img[src="${WORDMARK_PATH}"]`).first()).toBeVisible()
      }

      if (route === '/privacy') {
        await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible()
        await expect(page.getByRole('button', { name: 'Go back' })).toBeHidden()
      }

      if (route === '/') {
        await expect(page.getByRole('button', { name: 'Go back' })).toHaveCount(0)
      }

      if (route === '/lookbook' || route === '/login') {
        await expect(page.getByRole('button', { name: 'Go back' })).toBeHidden()
      }

      const dir = artifactDir()
      mkdirSync(dir, { recursive: true })
      await captureRouteScreenshot(page, testInfo, route, 'desktop')
      await assertNoDesktopOverflow(page)
      await assertNoPageErrors(errors)
    })
  }
})
