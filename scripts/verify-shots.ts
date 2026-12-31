import 'dotenv/config'
import path from 'node:path'
import {
  DESKTOP_VIEWPORT,
  PHONE_VIEWPORT,
  VERIFY_BASE_URL,
  VERIFY_CLIENT_ROUTES,
  VERIFY_PUBLIC_ROUTES,
  VERIFY_STAFF_ROUTES,
  clientStoragePath,
  ensureDir,
  launchChromium,
  newDesktopContext,
  newPhoneContext,
  routeSlug,
  screenshotPage,
  staffStoragePath,
  verifyArtifactDir,
  waitForAppReady,
  waitForPaintedPage,
} from './verify-lib'

async function capture(
  label: string,
  viewport: { width: number; height: number },
  storageState: string | undefined,
  routes: readonly string[],
) {
  const browser = await launchChromium()
  const context =
    viewport.width === PHONE_VIEWPORT.width
      ? await newPhoneContext(browser, { storageState })
      : await newDesktopContext(browser, storageState)
  const page = await context.newPage()
  const dir = ensureDir(path.join(verifyArtifactDir(), 'shots'))
  try {
    for (const route of routes) {
      await page.goto(`${VERIFY_BASE_URL}${route}`, { waitUntil: 'load' })
      await waitForPaintedPage(page)
      const heading =
        route === '/'
          ? /Hand-painted nails/
          : route === '/lookbook'
            ? 'Finished sets'
            : route === '/login'
              ? 'Sign in'
              : route === '/privacy'
                ? 'Privacy policy'
                : route === '/about'
                  ? "Hi, I'm Leisel!"
                  : route === '/my-nails'
                    ? /Hi /
                    : route === '/studio'
                      ? 'Studio home'
                      : route === '/studio/sets'
                        ? 'All sets'
                        : route === '/studio/earnings'
                          ? 'Earnings'
                          : null
      if (heading) await page.getByRole('heading', { name: heading }).waitFor({ timeout: 20_000 })
      if (route === '/about') await page.waitForTimeout(1200)
      const file = path.join(dir, `${label}-${viewport.width}-${routeSlug(route)}.png`)
      await screenshotPage(page, file)
      console.log(file)
    }
  } finally {
    await context.close()
    await browser.close()
  }
}

async function main() {
  await waitForAppReady()
  await capture('public', PHONE_VIEWPORT, undefined, VERIFY_PUBLIC_ROUTES)
  await capture('public', DESKTOP_VIEWPORT, undefined, VERIFY_PUBLIC_ROUTES)
  await capture('client', PHONE_VIEWPORT, clientStoragePath(), VERIFY_CLIENT_ROUTES)
  await capture('client', DESKTOP_VIEWPORT, clientStoragePath(), VERIFY_CLIENT_ROUTES)
  await capture('staff', PHONE_VIEWPORT, staffStoragePath(), VERIFY_STAFF_ROUTES)
  await capture('staff', DESKTOP_VIEWPORT, staffStoragePath(), VERIFY_STAFF_ROUTES)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
