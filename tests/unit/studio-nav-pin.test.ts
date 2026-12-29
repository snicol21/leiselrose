import { chromium, webkit, devices, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'leisel@example.com'
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || ''

async function appReachable(url: string) {
  try {
    const response = await fetch(url, { redirect: 'manual' })
    return response.status > 0
  } catch {
    return false
  }
}

async function loginAsAdmin(page: Page) {
  const response = await page.request.post(`${APP_URL}/api/auth/login`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  })
  expect(response.ok()).toBe(true)
}

async function pinReport(page: Page) {
  return page.evaluate(() => {
    const nav = document.querySelector('.studio-nav')
    const header = document.querySelector('.site-header')
    const navBox = nav?.getBoundingClientRect()
    const headerBox = header?.getBoundingClientRect()
    return {
      scrollY: window.scrollY,
      innerHeight: window.innerHeight,
      navPosition: nav ? getComputedStyle(nav).position : '',
      navBottom: navBox?.bottom ?? 0,
      headerTop: headerBox?.top ?? -1,
      headerPosition: header ? getComputedStyle(header).position : '',
      bodyOverflowX: getComputedStyle(document.body).overflowX,
      bodyOverflowY: getComputedStyle(document.body).overflowY,
    }
  })
}

describe('studio nav stays pinned to the viewport', () => {
  let desktop: Browser
  let phone: Browser
  let live = false

  beforeAll(async () => {
    live = Boolean(ADMIN_PASSWORD) && (await appReachable(`${APP_URL}/login`))
    if (!live) return
    desktop = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] })
    phone = await webkit.launch()
  }, 60000)

  afterAll(async () => {
    await desktop?.close()
    await phone?.close()
  })

  it('pins the desktop studio nav and sticky header after a mid-page scroll', async () => {
    if (!live) return
    const page = await desktop.newPage({ viewport: { width: 1280, height: 800 } })
    await loginAsAdmin(page)
    await page.goto(`${APP_URL}/studio/clients`, { waitUntil: 'networkidle' })
    await page.locator('.studio-nav').waitFor({ state: 'visible' })
    await page.evaluate(() => {
      const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      window.scrollTo({ top: Math.round(max / 2), behavior: 'instant' })
    })
    const report = await pinReport(page)
    expect(report.scrollY).toBeGreaterThan(200)
    expect(report.navPosition).toBe('fixed')
    expect(Math.abs(report.navBottom - report.innerHeight)).toBeLessThanOrEqual(2)
    expect(report.headerPosition).toBe('sticky')
    expect(Math.abs(report.headerTop)).toBeLessThanOrEqual(1)
    expect(report.bodyOverflowY).toBe('visible')
    await page.close()
  }, 60000)

  it('pins the phone studio nav and sticky header after a mid-page scroll', async () => {
    if (!live) return
    const context = await phone.newContext({
      ...devices['iPhone 13'],
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    })
    const page = await context.newPage()
    await loginAsAdmin(page)
    await page.goto(`${APP_URL}/studio/clients`, { waitUntil: 'networkidle' })
    await page.locator('.studio-nav').waitFor({ state: 'visible' })
    await page.evaluate(() => {
      const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      window.scrollTo({ top: Math.round(max / 2), behavior: 'instant' })
    })
    const report = await pinReport(page)
    expect(report.scrollY).toBeGreaterThan(200)
    expect(report.navPosition).toBe('fixed')
    expect(Math.abs(report.navBottom - report.innerHeight)).toBeLessThanOrEqual(2)
    expect(report.headerPosition).toBe('sticky')
    expect(Math.abs(report.headerTop)).toBeLessThanOrEqual(1)
    expect(report.bodyOverflowY).toBe('visible')
    await context.close()
  }, 60000)
})
