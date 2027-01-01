import 'dotenv/config'
import type { Page } from '@playwright/test'
import {
  applyVerifyEnv,
  fail,
  openStaffPhoneSession,
  resolveVerifyBase,
  stopProcess,
  tapSize,
  waitForPaintedPage,
} from './verify-lib'

const PORT = process.env.CLIENT_CARD_HISTORY_PORT || '3016'
const HISTORY_PATH = /^\/studio\/clients\/\d+$/
const NAME = 'Test Client'

async function openClients(page: Page, base: string) {
  await page.goto(`${base}/studio/clients`, { waitUntil: 'domcontentloaded' })
  await waitForPaintedPage(page)
  await page.locator('#client-search').fill(NAME)
  const card = page.locator('.client-card').filter({
    has: page.getByRole('link', { name: NAME, exact: true }),
  })
  await card.first().waitFor({ timeout: 15_000 })
  if ((await card.count()) !== 1) fail(`Expected one ${NAME} card after search.`)
  return card
}

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  const resolved = await resolveVerifyBase(env, PORT, 'pnpm build failed before the client card history check.')
  const base = resolved.base
  const server = resolved.server
  try {
    const session = await openStaffPhoneSession(base)
    const { browser, context, page } = session
    try {
      let card = await openClients(page, base)

      const hit = card.locator('a.client-card-hit')
      if ((await hit.count()) !== 1) fail('Client card is missing the history hit link.')
      const hitHref = await hit.getAttribute('href')
      if (!hitHref || !HISTORY_PATH.test(hitHref)) fail(`Client card history href was "${hitHref || ''}".`)
      const hitName = (await hit.getAttribute('aria-label')) || ''
      if (!hitName.includes(NAME)) fail(`Client card accessible name was "${hitName}".`)
      await tapSize(hit, 'Client card history link')

      await card.getByRole('button', { name: `More actions for ${NAME}` }).click()
      await card.getByRole('link', { name: 'Preview as client' }).waitFor({ timeout: 8_000 })
      if ((await card.getByRole('link', { name: 'View history' }).count()) > 0) {
        fail('More menu still shows the redundant View history item.')
      }
      if (new URL(page.url()).pathname !== '/studio/clients') fail(`Tapping More navigated to ${page.url()}.`)

      await card.locator('.client-history-summary').click()
      await page.waitForURL((url) => HISTORY_PATH.test(url.pathname), { timeout: 15_000 })
      await waitForPaintedPage(page)
      if (!page.url().includes(hitHref)) {
        fail(`Tapping the client card did not open ${hitHref}. Landed on ${page.url()}.`)
      }

      card = await openClients(page, base)
      const focusedHit = card.locator('a.client-card-hit')
      await focusedHit.focus()
      if (!(await focusedHit.evaluate((node) => node === document.activeElement))) {
        fail('Client card history link was not focusable.')
      }
      await page.keyboard.press('Enter')
      await page.waitForURL((url) => HISTORY_PATH.test(url.pathname), { timeout: 15_000 })
      await waitForPaintedPage(page)
      if (!page.url().includes(hitHref)) {
        fail(`Enter on the client card did not open ${hitHref}. Landed on ${page.url()}.`)
      }
      await context.close()
    } finally {
      await browser.close()
    }

    const seconds = ((Date.now() - started) / 1000).toFixed(1)
    console.log(`verify:client-card-history finished in ${seconds}s`)
    if (Date.now() - started > 120_000) fail('verify:client-card-history took longer than 2 minutes.')
  } finally {
    stopProcess(server)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
