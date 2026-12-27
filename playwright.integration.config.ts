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

export default defineConfig({
  testDir: './tests/integration',
  testMatch: '**/*.spec.ts',
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: 'list',
  outputDir: 'test-results/verify-integration-playwright',
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'off',
    video: 'off',
  },
  projects: [
    {
      name: 'integration-api',
      testMatch: '**/flows.spec.ts',
      use: { ...devices['Desktop Chrome'], browserName: 'chromium' },
    },
    {
      name: 'studio-webkit-mobile',
      testMatch: '**/studio-ui.spec.ts',
      use: iphoneWebKit,
    },
    {
      name: 'studio-webkit-standalone',
      testMatch: '**/studio-ui.spec.ts',
      use: iphoneWebKit,
    },
    {
      name: 'studio-chromium-desktop',
      testMatch: '**/studio-ui.spec.ts',
      use: {
        ...devices['Desktop Chrome'],
        browserName: 'chromium',
        viewport: { width: 1440, height: 900 },
        colorScheme: 'dark',
      },
    },
  ],
  webServer: isLocalBaseUrl(baseURL)
    ? {
        command: 'pnpm dev',
        reuseExistingServer: true,
        url: 'http://localhost:3000',
        timeout: 180_000,
      }
    : undefined,
})
