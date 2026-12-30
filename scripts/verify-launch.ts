import 'dotenv/config'
import path from 'node:path'
import {
  VERIFY_BASE_URL,
  ensureDir,
  fail,
  launchWebkit,
  meanAbsDiff,
  newPhoneContext,
  sampleRgb,
  screenshotPage,
  verifyArtifactDir,
  waitForAppReady,
  writeFrameStrip,
} from './verify-lib'

const FRAME_MS = [0, 400, 1200, 1580, 2500, 2900] as const
const SPLASH = path.resolve(process.cwd(), 'public/splash/apple-splash-1170x2532.png')

async function main() {
  await waitForAppReady()
  const dir = ensureDir(path.join(verifyArtifactDir(), 'launch'))
  const browser = await launchWebkit()
  const context = await newPhoneContext(browser, { standalone: true })
  const page = await context.newPage()
  const frames: string[] = []
  try {
    await page.goto(`${VERIFY_BASE_URL}/`, { waitUntil: 'commit' })
    await page.locator('.app-launch-loader-boot').waitFor({ state: 'visible', timeout: 10_000 })
    const started = Date.now()
    for (const at of FRAME_MS) {
      const wait = Math.max(0, at - (Date.now() - started))
      if (wait) await page.waitForTimeout(wait)
      const file = path.join(dir, `frame-${String(at).padStart(4, '0')}.png`)
      await screenshotPage(page, file)
      frames.push(file)
    }
    const first = frames[0]
    if (!first) fail('Launch capture wrote no frames.')
    const corner = await sampleRgb(first, 8, 8)
    if (corner.r > 40 || corner.g > 40 || corner.b > 40) {
      fail(`Launch first frame was not dark: rgb(${corner.r}, ${corner.g}, ${corner.b}).`)
    }
    const diff = await meanAbsDiff(SPLASH, first)
    console.log(
      `splash vs first overlay mean=${diff.mean.toFixed(4)} over8=${(diff.overRatio * 100).toFixed(4)}%`,
    )
    if (diff.mean > 8) {
      fail(`Splash vs first overlay mean abs diff ${diff.mean.toFixed(4)} exceeded 8.`)
    }
    const strip = await writeFrameStrip(frames, path.join(dir, 'launch-frame-strip.png'))
    console.log(strip)
  } finally {
    await context.close()
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
