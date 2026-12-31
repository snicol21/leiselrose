import 'dotenv/config'
import type { Page } from '@playwright/test'
import { applyVerifyEnv, fail, launchWebkit, newPhoneContext, waitForAppReady, VERIFY_BASE_URL } from './verify-lib'

const POLICY_PAGES = [
  { path: '/privacy', label: 'Privacy', heading: 'Privacy policy' },
  { path: '/sms-policy', label: 'SMS policy', heading: 'SMS policy' },
  { path: '/terms', label: 'Terms', heading: 'Terms and photo permission' },
] as const

const REDIRECTS = [
  { from: '/legal', path: '/privacy', label: 'Privacy' },
  { from: '/legal#privacy', path: '/privacy', label: 'Privacy' },
  { from: '/legal#sms', path: '/sms-policy', label: 'SMS policy' },
  { from: '/legal#terms', path: '/terms', label: 'Terms' },
  { from: '/privacy-policy', path: '/privacy', label: 'Privacy' },
  { from: '/sms-terms', path: '/sms-policy', label: 'SMS policy' },
  { from: '/sms', path: '/sms-policy', label: 'SMS policy' },
  { from: '/privacy/', path: '/privacy', label: 'Privacy' },
] as const

type ActiveLink = {
  label: string
  current: string | null
}

async function readActive(page: Page, selector: string): Promise<ActiveLink[]> {
  return page.locator(selector).evaluateAll((nodes) =>
    nodes.map((node) => ({
      label: (node.textContent || '').trim(),
      current: node.getAttribute('aria-current'),
    })),
  )
}

async function assertPolicyActive(
  page: Page,
  expected: { path: string; label: string; heading: string },
  step: string,
) {
  await page.waitForURL((url) => url.pathname.replace(/\/$/, '') === expected.path, { timeout: 10_000 })
  await page.getByRole('heading', { name: expected.heading }).waitFor({ timeout: 10_000 })

  const footer = await readActive(page, '.site-footer-legal-nav a')
  const jumps = await readActive(page, '.legal-jump a')
  const footerActive = footer.filter((link) => link.current === 'page')
  const jumpActive = jumps.filter((link) => link.current === 'page')

  if (footer.length !== 3) fail(`${step}: expected 3 footer legal links, found ${footer.length}.`)
  if (jumps.length !== 3) fail(`${step}: expected 3 legal jump links, found ${jumps.length}.`)
  if (footerActive.length !== 1 || footerActive[0]?.label !== expected.label) {
    fail(`${step}: footer legal active is ${JSON.stringify(footerActive)}, expected ${expected.label}.`)
  }
  if (jumpActive.length !== 1 || jumpActive[0]?.label !== expected.label) {
    fail(`${step}: legal jump active is ${JSON.stringify(jumpActive)}, expected ${expected.label}.`)
  }
}

async function main() {
  Object.assign(process.env, applyVerifyEnv())
  await waitForAppReady()
  const started = Date.now()
  const browser = await launchWebkit()
  const context = await newPhoneContext(browser, { standalone: true })
  const page = await context.newPage()

  try {
    for (const policy of POLICY_PAGES) {
      await page.goto(`${VERIFY_BASE_URL}${policy.path}`, { waitUntil: 'domcontentloaded' })
      await assertPolicyActive(page, policy, `direct ${policy.path}`)
    }

    await page.goto(`${VERIFY_BASE_URL}/privacy`, { waitUntil: 'domcontentloaded' })
    await assertPolicyActive(page, POLICY_PAGES[0], 'client start privacy')

    await page.locator('.site-footer-legal-nav').getByRole('link', { name: 'SMS policy', exact: true }).click()
    await assertPolicyActive(page, POLICY_PAGES[1], 'footer privacy to sms')

    await page.locator('.legal-jump').getByRole('link', { name: 'Terms', exact: true }).click()
    await assertPolicyActive(page, POLICY_PAGES[2], 'jump sms to terms')

    await page.locator('.site-footer-legal-nav').getByRole('link', { name: 'Privacy', exact: true }).click()
    await assertPolicyActive(page, POLICY_PAGES[0], 'footer terms to privacy')

    await page.goBack()
    await assertPolicyActive(page, POLICY_PAGES[2], 'back to terms')

    await page.goForward()
    await assertPolicyActive(page, POLICY_PAGES[0], 'forward to privacy')

    for (const hop of REDIRECTS) {
      await page.goto(`${VERIFY_BASE_URL}${hop.from}`, { waitUntil: 'domcontentloaded' })
      const landed = POLICY_PAGES.find((policy) => policy.path === hop.path)
      if (!landed) fail(`Missing policy fixture for ${hop.path}.`)
      await assertPolicyActive(page, landed, `redirect ${hop.from}`)
    }
  } finally {
    await context.close()
    await browser.close()
  }

  const elapsed = Date.now() - started
  if (elapsed > 120_000) fail(`Nav active check took ${elapsed}ms, over the 2 minute limit.`)
  console.log(`verify-nav-active finished in ${elapsed}ms`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
