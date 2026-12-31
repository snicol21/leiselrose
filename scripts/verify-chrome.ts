import 'dotenv/config'
import {
  PHONE_VIEWPORT,
  VERIFY_BASE_URL,
  fail,
  launchWebkit,
  newPhoneContext,
  staffStoragePath,
  waitForAppReady,
  waitForPaintedPage,
} from './verify-lib'

async function main() {
  await waitForAppReady()
  const browser = await launchWebkit()
  const publicContext = await newPhoneContext(browser, { standalone: true })
  const publicPage = await publicContext.newPage()
  try {
    await publicPage.goto(`${VERIFY_BASE_URL}/lookbook`, { waitUntil: 'load' })
    await waitForPaintedPage(publicPage)
    await publicPage.locator('.floating-back').waitFor({ timeout: 10_000 })
    const publicGap = await publicPage.evaluate(() => {
      const button = document.querySelector('.floating-back')
      const header = document.querySelector('.site-header')
      if (!(button instanceof HTMLElement) || !(header instanceof HTMLElement)) return null
      const back = button.getBoundingClientRect()
      const head = header.getBoundingClientRect()
      return {
        display: getComputedStyle(button).display,
        gap: window.innerHeight - back.bottom,
        headerTop: head.top,
      }
    })
    if (!publicGap) fail('Public standalone chrome nodes were missing.')
    if (publicGap.display === 'none') fail('Standalone floating back stayed hidden on /lookbook.')
    if (publicGap.gap < 8 || publicGap.gap > 40) {
      fail(`Public floating back gap ${publicGap.gap.toFixed(1)}px was outside 8 to 40.`)
    }
    if (publicGap.headerTop > 8) fail(`Standalone header top ${publicGap.headerTop.toFixed(1)}px was not pinned.`)
    console.log(`public chrome gap=${publicGap.gap.toFixed(1)} headerTop=${publicGap.headerTop.toFixed(1)}`)
  } finally {
    await publicContext.close()
  }

  const staffContext = await newPhoneContext(browser, {
    standalone: true,
    storageState: staffStoragePath(),
  })
  const staffPage = await staffContext.newPage()
  try {
    await staffPage.goto(`${VERIFY_BASE_URL}/studio`, { waitUntil: 'load' })
    await waitForPaintedPage(staffPage)
    await staffPage.locator('.studio-nav').waitFor({ timeout: 20_000 })
    const studio = await staffPage.evaluate(() => {
      const nav = document.querySelector('.studio-nav')
      const header = document.querySelector('.site-header')
      if (!(nav instanceof HTMLElement) || !(header instanceof HTMLElement)) return null
      const navBox = nav.getBoundingClientRect()
      const head = header.getBoundingClientRect()
      return {
        navBottom: window.innerHeight - navBox.bottom,
        headerTop: head.top,
        viewport: window.innerHeight,
        expected: 844,
      }
    })
    if (!studio) fail('Studio standalone chrome nodes were missing.')
    if (Math.abs(studio.navBottom) > 2) {
      fail(`Studio tab bar bottom gap ${studio.navBottom.toFixed(1)}px was not pinned.`)
    }
    if (studio.headerTop > 8) fail(`Studio header top ${studio.headerTop.toFixed(1)}px was not pinned.`)
    if (studio.viewport !== PHONE_VIEWPORT.height) {
      fail(`Standalone viewport height ${studio.viewport} was not ${PHONE_VIEWPORT.height}.`)
    }
    console.log(`studio chrome navBottom=${studio.navBottom.toFixed(1)} headerTop=${studio.headerTop.toFixed(1)}`)
  } finally {
    await staffContext.close()
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
