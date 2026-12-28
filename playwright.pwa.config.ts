import { defineConfig, devices } from '@playwright/test'
import 'dotenv/config'

const baseURL =
  process.env.PLAYWRIGHT_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

function isLocalBaseUrl(url: string) {
  try {
    const parsed = new URL(url)
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
  } catch {
    return false
  }
}

const iphoneWebKit = {
  ...devices['iPhone 13'],
  browserName: 'webkit' as const,
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  colorScheme: 'dark' as const,
}

const desktopChromium = {
  ...devices['Desktop Chrome'],
  browserName: 'chromium' as const,
  viewport: { width: 1440, height: 900 },
  colorScheme: 'dark' as const,
}

export default defineConfig({
  testDir: './tests/pwa',
  testMatch: '**/*.spec.ts',
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  outputDir: 'test-results/verify-pwa-playwright',
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'off',
    video: 'off',
    storageState: process.env.VERIFY_PWA_STORAGE_STATE || undefined,
  },
  projects: [
    {
      name: 'webkit-mobile',
      testMatch: ['**/pwa-visual-harness.spec.ts', '**/pwa-navigation.spec.ts', '**/studio-more-nav.spec.ts'],
      use: iphoneWebKit,
    },
    {
      name: 'webkit-standalone',
      testMatch: ['**/pwa-visual-harness.spec.ts', '**/pwa-navigation.spec.ts', '**/studio-more-nav.spec.ts'],
      use: iphoneWebKit,
    },
    {
      name: 'chromium-desktop',
      testMatch: '**/desktop-viewport.spec.ts',
      use: desktopChromium,
    },
  ],
  webServer: isLocalBaseUrl(baseURL)
    ? {
        command: 'pnpm dev',
        reuseExistingServer: true,
        url: 'http://localhost:3000',
        timeout: 120_000,
      }
    : undefined,
})
