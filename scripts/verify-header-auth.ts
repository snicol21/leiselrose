import 'dotenv/config'
import path from 'node:path'
import {
  applyVerifyEnv,
  ensureDir,
  fail,
  launchWebkit,
  newPhoneContext,
  readTestLoginToken,
  resolveVerifyBase,
  screenshotPage,
  stopProcess,
  waitForPaintedPage,
} from './verify-lib'

const PORT = process.env.HEADER_AUTH_PORT || '3016'
const ARTIFACT_DIR = process.env.VERIFY_HEADER_AUTH_ARTIFACT_DIR
  || (process.env.VERIFY_ARTIFACT_DIR
    ? path.join(process.env.VERIFY_ARTIFACT_DIR, 'header-auth')
    : '/opt/cursor/artifacts')

async function headerHasSignIn(page: import('@playwright/test').Page) {
  return page.locator('.site-header').getByRole('link', { name: 'Sign in', exact: true }).first().isVisible()
}

async function waitForSignedInHeader(page: import('@playwright/test').Page) {
  await page.locator('.site-header').getByRole('link', { name: 'My nails', exact: true }).first().waitFor({
    timeout: 8_000,
  })
  if (await headerHasSignIn(page)) fail('Signed-in header still showed Sign in.')
}

async function applySessionCookie(
  context: import('@playwright/test').BrowserContext,
  token: string,
  base: string,
) {
  await context.addCookies([{ name: 'payload-token', value: token, url: base }])
}

async function refreshHeaderSession(page: import('@playwright/test').Page) {
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
}

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  const { base, server } = await resolveVerifyBase(
    env,
    PORT,
    'pnpm build failed before the header auth check.',
  )
  try {
    ensureDir(ARTIFACT_DIR)
    const staffToken = await readTestLoginToken(base, 'staff')
    const clientToken = await readTestLoginToken(base, 'client')
    const browser = await launchWebkit()
    try {
      const loggedOut = await newPhoneContext(browser, { standalone: true })
      const loggedOutPage = await loggedOut.newPage()
      await loggedOutPage.goto(`${base}/`, { waitUntil: 'domcontentloaded' })
      await waitForPaintedPage(loggedOutPage)
      if (!(await headerHasSignIn(loggedOutPage))) fail('Logged-out home did not show Sign in.')
      await screenshotPage(loggedOutPage, path.join(ARTIFACT_DIR, 'header-auth-logged-out-390.png'))

      await applySessionCookie(loggedOut, staffToken, base)
      await refreshHeaderSession(loggedOutPage)
      await waitForSignedInHeader(loggedOutPage)
      await screenshotPage(loggedOutPage, path.join(ARTIFACT_DIR, 'header-auth-after-login-390.png'))

      for (const route of ['/', '/lookbook', '/studio'] as const) {
        await loggedOutPage.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' })
        await waitForPaintedPage(loggedOutPage)
        await waitForSignedInHeader(loggedOutPage)
      }
      await screenshotPage(loggedOutPage, path.join(ARTIFACT_DIR, 'header-auth-studio-390.png'))

      await loggedOutPage.goto(`${base}/lookbook`, { waitUntil: 'domcontentloaded' })
      await waitForPaintedPage(loggedOutPage)
      await loggedOutPage.goto(`${base}/studio`, { waitUntil: 'domcontentloaded' })
      await waitForPaintedPage(loggedOutPage)
      await loggedOutPage.goBack()
      await waitForPaintedPage(loggedOutPage)
      await waitForSignedInHeader(loggedOutPage)
      await loggedOutPage.goForward()
      await waitForPaintedPage(loggedOutPage)
      await waitForSignedInHeader(loggedOutPage)

      const loginStarted = Date.now()
      await loggedOutPage.goto(`${base}/login`, { waitUntil: 'domcontentloaded' })
      await loggedOutPage.waitForURL((url) => url.pathname === '/studio', { timeout: 2_000 })
      if (Date.now() - loginStarted > 2_000) fail('Signed-in /login redirect took longer than 2s.')
      await loggedOutPage.waitForTimeout(2_000)
      const skeletonVisible = await loggedOutPage.locator('.route-pending-skeleton, .site-main.is-route-pending').count()
      if (skeletonVisible > 0) fail('Login skeleton was still visible 2s after visiting /login while signed in.')
      if (await loggedOutPage.locator('.studio-nav').count() === 0) {
        fail('Studio nav missing after signed-in /login redirected to /studio.')
      }
      if (loggedOutPage.url().includes('/login')) fail('Signed-in /login stayed on the login route.')

      await loggedOutPage.goto(`${base}/`, { waitUntil: 'domcontentloaded' })
      await waitForPaintedPage(loggedOutPage)
      await loggedOutPage.getByRole('button', { name: 'Menu' }).click()
      await loggedOutPage.locator('#site-menu form').evaluate((form) => {
        if (form instanceof HTMLFormElement) form.submit()
      })
      await loggedOutPage.waitForURL((url) => url.pathname === '/', { timeout: 8_000 })
      await waitForPaintedPage(loggedOutPage)
      await loggedOutPage.getByRole('link', { name: 'Sign in', exact: true }).first().waitFor({ timeout: 8_000 })
      if (await headerHasSignIn(loggedOutPage) === false) fail('Header did not return to Sign in after sign out.')
      await loggedOut.close()

      const coldToken = await readTestLoginToken(base, 'staff')
      const cold = await newPhoneContext(browser, { standalone: true })
      await applySessionCookie(cold, coldToken, base)
      const coldPage = await cold.newPage()
      await coldPage.goto(`${base}/studio`, { waitUntil: 'domcontentloaded' })
      await waitForPaintedPage(coldPage)
      await waitForSignedInHeader(coldPage)
      if (await headerHasSignIn(coldPage)) fail('Cold signed-in Studio launch still showed Sign in.')
      if (await coldPage.locator('.studio-nav').count() === 0) fail('Studio nav missing on /studio.')
      await cold.close()

      const client = await newPhoneContext(browser, { standalone: true })
      await client.addCookies([{ name: 'payload-token', value: clientToken, url: base }])
      const clientPage = await client.newPage()
      await clientPage.goto(`${base}/`, { waitUntil: 'domcontentloaded' })
      await waitForPaintedPage(clientPage)
      await clientPage.locator('.site-header').getByRole('link', { name: 'My nails', exact: true }).first().waitFor({
        timeout: 8_000,
      })
      const clientLoginStarted = Date.now()
      await clientPage.goto(`${base}/login`, { waitUntil: 'domcontentloaded' })
      await clientPage.waitForURL((url) => url.pathname === '/my-nails', { timeout: 2_000 })
      if (Date.now() - clientLoginStarted > 2_000) fail('Signed-in client /login redirect took longer than 2s.')
      await client.close()
    } finally {
      await browser.close()
    }
  } finally {
    stopProcess(server)
  }

  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  console.log(`verify:header-auth finished in ${seconds}s`)
  if (Date.now() - started > 120_000) fail('verify:header-auth took longer than 2 minutes.')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
