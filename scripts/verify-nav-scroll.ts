import 'dotenv/config'
import { applyVerifyEnv, fail, launchWebkit, waitForAppReady } from './verify-lib'
import { runNavScrollCheck } from './nav-scroll-check'

async function main() {
  Object.assign(process.env, applyVerifyEnv())
  await waitForAppReady()
  const started = Date.now()
  const browser = await launchWebkit()
  try {
    const counts = await runNavScrollCheck(browser)
    if (counts.links < 1) fail('Nav scroll check covered no nav items.')
    const seconds = ((Date.now() - started) / 1000).toFixed(1)
    console.log(
      `nav-scroll check covered ${counts.routes} routes, ${counts.links} links, ${counts.drilldowns} drill-downs in ${seconds}s`,
    )
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
