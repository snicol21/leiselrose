import 'dotenv/config'
import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Page } from '@playwright/test'
import sharp from 'sharp'
import {
  PHONE_VIEWPORT,
  VERIFY_BASE_URL,
  emulateStandalone,
  ensureDir,
  fail,
  launchChromium,
  staffStoragePath,
  verifyArtifactDir,
  waitForAppReady,
} from './verify-lib'

const LAUNCH_BG = { r: 11, g: 10, b: 12 }
const CHANNEL_SLACK = 3
const SAMPLE_MS = 3200
const MIN_FRAMES = 40

type CornerSample = {
  t: number
  r: number
  g: number
  b: number
}

function isLaunchBackground(sample: CornerSample) {
  return (
    Math.abs(sample.r - LAUNCH_BG.r) <= CHANNEL_SLACK &&
    Math.abs(sample.g - LAUNCH_BG.g) <= CHANNEL_SLACK &&
    Math.abs(sample.b - LAUNCH_BG.b) <= CHANNEL_SLACK
  )
}

function hex(sample: CornerSample) {
  return `#${[sample.r, sample.g, sample.b].map((value) => value.toString(16).padStart(2, '0')).join('')}`
}

async function cornerFromPng(buf: Buffer) {
  const pixel = await sharp(buf).extract({ left: 8, top: 8, width: 1, height: 1 }).raw().toBuffer()
  return { r: pixel[0] ?? 0, g: pixel[1] ?? 0, b: pixel[2] ?? 0 }
}

async function captureLaunchCorners(page: Page, dir: string, label: string, route: string) {
  const client = await page.context().newCDPSession(page)
  const samples: CornerSample[] = []
  const started = Date.now()
  let sawLaunchPaint = false
  let launchStarted = 0
  await page.goto(`${VERIFY_BASE_URL}${route}`, { waitUntil: 'commit' })
  while (Date.now() - started < SAMPLE_MS + 2000) {
    if (sawLaunchPaint && Date.now() - launchStarted >= SAMPLE_MS) break
    let shot: { data: string }
    try {
      shot = await client.send('Page.captureScreenshot', { format: 'png' })
    } catch {
      continue
    }
    const buf = Buffer.from(shot.data, 'base64')
    const corner = await cornerFromPng(buf)
    const sample = { t: Date.now() - started, ...corner }
    if (!sawLaunchPaint) {
      if (!isLaunchBackground(sample)) continue
      sawLaunchPaint = true
      launchStarted = Date.now()
    }
    samples.push(sample)
    if (samples.length <= 6 || !isLaunchBackground(sample)) {
      writeFileSync(path.join(dir, `${label}-${String(samples.length).padStart(3, '0')}.png`), buf)
    }
  }
  const first = samples[0]
  const last = samples[samples.length - 1]
  if (!first || !last) fail(`${label} never painted the launch background.`)
  if (samples.length < MIN_FRAMES) {
    fail(`${label} sampled ${samples.length} launch frames, expected at least ${MIN_FRAMES}.`)
  }
  const bad = samples.filter((sample) => !isLaunchBackground(sample))
  const unique = [...new Set(samples.map((sample) => hex(sample)))]
  console.log(
    `${label} frames=${samples.length} unique=${unique.join(',')} first=${hex(first)} last=${hex(last)}`,
  )
  console.log(`${label} timeline ${samples.map((sample) => `${sample.t}:${hex(sample)}`).join(' ')}`)
  if (bad.length) {
    fail(
      `${label} launch corner left #0B0A0C: ${bad
        .slice(0, 8)
        .map((sample) => `${sample.t}ms ${hex(sample)}`)
        .join(', ')}`,
    )
  }
  return samples
}

async function runRoute(route: string, storageState?: string) {
  const browser = await launchChromium()
  const context = await browser.newContext({
    viewport: PHONE_VIEWPORT,
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'dark',
    storageState,
  })
  await emulateStandalone(context)
  const page = await context.newPage()
  const dir = ensureDir(path.join(verifyArtifactDir(), 'launch-flicker'))
  try {
    await captureLaunchCorners(page, dir, route === '/' ? 'home' : 'studio', route)
  } finally {
    await context.close()
    await browser.close()
  }
}

async function main() {
  await waitForAppReady()
  const storage = staffStoragePath()
  if (!existsSync(storage)) fail('Staff storage state is missing. Run pnpm verify:login.')
  await runRoute('/')
  await runRoute('/studio', storage)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
