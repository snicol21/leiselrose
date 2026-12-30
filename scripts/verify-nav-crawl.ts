import 'dotenv/config'
import { applyVerifyEnv, fail, launchWebkit, waitForAppReady } from './verify-lib'
import { runNavScrollCrawl } from './nav-scroll-crawl'

async function main() {
  Object.assign(process.env, applyVerifyEnv())
  await waitForAppReady()
  const browser = await launchWebkit()
  try {
    const counts = await runNavScrollCrawl(browser)
    if (counts.routes < 1 || counts.links < 1) {
      fail(`Nav scroll crawl covered too little: ${counts.routes} routes, ${counts.links} links.`)
    }
    console.log(
      `nav-scroll crawl covered ${counts.routes} routes, ${counts.links} nav links, ${counts.drilldowns} drill-downs`,
    )
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
