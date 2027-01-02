import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { chromium, webkit, type Browser, type BrowserContext, type Page } from '@playwright/test'
import sharp from 'sharp'
import {
  INTEGRATION_CLIENT_STORAGE_FILE,
  INTEGRATION_STAFF_STORAGE_FILE,
} from '../src/lib/integration-fixtures'

export const VERIFY_BASE_URL =
  process.env.PLAYWRIGHT_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

export const PHONE_VIEWPORT = { width: 390, height: 844 } as const
export const DESKTOP_VIEWPORT = { width: 1280, height: 800 } as const

export const VERIFY_PUBLIC_ROUTES = ['/', '/lookbook', '/login', '/privacy', '/about'] as const
export const VERIFY_CLIENT_ROUTES = ['/my-nails'] as const
export const VERIFY_STAFF_ROUTES = ['/studio', '/studio/sets', '/studio/earnings'] as const

export function verifyArtifactDir() {
  if (process.env.VERIFY_ARTIFACT_DIR) return process.env.VERIFY_ARTIFACT_DIR
  if (existsSync('/opt/cursor/artifacts')) return '/opt/cursor/artifacts/verify'
  return path.join('test-results', 'verify')
}

export function ensureDir(dir: string) {
  mkdirSync(dir, { recursive: true })
  return dir
}

export function fail(message: string): never {
  throw new Error(message)
}

export async function tapSize(
  locator: { boundingBox: () => Promise<{ width: number; height: number } | null> },
  label: string,
) {
  const box = await locator.boundingBox()
  if (!box) fail(`${label} had no tap box.`)
  if (box.height < 44 || box.width < 44) {
    fail(`${label} tap target was ${Math.round(box.width)}x${Math.round(box.height)}, expected at least 44px.`)
  }
}

export function runOrExit(command: string, args: string[], env: NodeJS.ProcessEnv = process.env) {
  const result = spawnSync(command, args, { stdio: 'inherit', env, shell: false })
  if (result.status !== 0) fail(`${command} ${args.join(' ')} exited ${result.status ?? 1}`)
}

export function applyVerifyEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return {
    ...env,
    ALLOW_TEST_SEED: 'true',
    INTEGRATION_TEST_MODE: 'true',
    SMS_DRY_RUN: 'true',
    EMAIL_DRY_RUN: 'true',
    TEST_LOGIN: 'true',
    NEXT_PUBLIC_APP_URL: env.NEXT_PUBLIC_APP_URL || VERIFY_BASE_URL,
  }
}

export async function waitForAppReady(baseURL = VERIFY_BASE_URL, timeoutMs = 120_000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(baseURL, { redirect: 'manual' })
      const html = await response.text()
      if (response.ok && html.includes('Hand-painted nails, made just for you.')) return
    } catch {
      void 0
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  fail(`App at ${baseURL} did not become ready.`)
}

export async function appIsReady(baseURL = VERIFY_BASE_URL) {
  try {
    const response = await fetch(baseURL, { redirect: 'manual' })
    const html = await response.text()
    return response.ok && html.includes('site-shell')
  } catch {
    return false
  }
}

export function startProductionServer(env: NodeJS.ProcessEnv): ChildProcess {
  return spawn('pnpm', ['start'], {
    stdio: 'inherit',
    env,
    detached: true,
  })
}

export function productionBuildExists() {
  return existsSync(path.resolve(process.cwd(), '.next/BUILD_ID'))
}

export async function resolveVerifyBase(
  env: NodeJS.ProcessEnv,
  port: string,
  missingBuildMessage: string,
) {
  const fromEnv = process.env.PLAYWRIGHT_BASE_URL?.replace(/\/$/, '')
  if (fromEnv) {
    await waitForAppReady(fromEnv)
    return { base: fromEnv, server: null as ChildProcess | null }
  }
  if (await appIsReady()) {
    return { base: VERIFY_BASE_URL, server: null as ChildProcess | null }
  }
  if (!productionBuildExists()) {
    runOrExit('pnpm', ['build'], env)
    if (!productionBuildExists()) fail(missingBuildMessage)
  }
  const base = `http://127.0.0.1:${port}`
  const server = startProductionServer({ ...env, NEXT_PUBLIC_APP_URL: base, PORT: port })
  try {
    await waitForAppReady(base)
    return { base, server }
  } catch (error) {
    stopProcess(server)
    throw error
  }
}

export async function readTestLoginToken(base: string, as: 'staff' | 'client') {
  const response = await fetch(`${base}/api/test/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ as }),
  })
  if (!response.ok) fail(`Test login as ${as} failed with HTTP ${response.status}.`)
  const cookies = response.headers.getSetCookie?.() ?? []
  const raw = cookies.find((value) => value.includes('payload-token=')) ?? response.headers.get('set-cookie') ?? ''
  const token = raw.match(/payload-token=([^;]+)/)?.[1]
  if (!token) fail(`Test login as ${as} did not set payload-token.`)
  return token
}

export function stopProcess(child: ChildProcess | null) {
  if (!child || child.killed || child.exitCode !== null || child.pid == null) return
  try {
    process.kill(-child.pid, 'SIGTERM')
  } catch {
    child.kill('SIGTERM')
  }
}

export async function launchChromium() {
  return chromium.launch()
}

export async function launchWebkit() {
  return webkit.launch()
}

export async function openStaffPhoneSession(base: string) {
  const token = await readTestLoginToken(base, 'staff')
  const browser = await launchWebkit()
  const context = await newPhoneContext(browser)
  await context.addCookies([{ name: 'payload-token', value: token, url: base }])
  const page = await context.newPage()
  return { browser, context, page }
}

export async function newPhoneContext(
  browser: Browser,
  opts: { standalone?: boolean; storageState?: string } = {},
) {
  const context = await browser.newContext({
    viewport: PHONE_VIEWPORT,
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'dark',
    storageState: opts.storageState && opts.storageState.length > 0 ? opts.storageState : undefined,
  })
  if (opts.standalone) await emulateStandalone(context)
  return context
}

export async function newDesktopContext(browser: Browser, storageState?: string) {
  return browser.newContext({
    viewport: DESKTOP_VIEWPORT,
    colorScheme: 'dark',
    storageState,
  })
}

export async function emulateStandalone(context: BrowserContext) {
  await context.addInitScript(() => {
    const original = window.matchMedia.bind(window)
    window.matchMedia = (query: string) => {
      const result = original(query)
      const media = String(query)
      const wantsStandalone = /\(\s*display-mode\s*:\s*standalone\s*\)/.test(media)
      const wantsBrowser = /\(\s*display-mode\s*:\s*browser\s*\)/.test(media)
      if (!wantsStandalone && !wantsBrowser) return result
      const matches = wantsStandalone ? true : wantsBrowser ? false : result.matches
      return {
        matches,
        media: result.media,
        onchange: result.onchange,
        addListener: result.addListener.bind(result),
        removeListener: result.removeListener.bind(result),
        addEventListener: result.addEventListener.bind(result),
        removeEventListener: result.removeEventListener.bind(result),
        dispatchEvent: result.dispatchEvent.bind(result),
      } as MediaQueryList
    }
    try {
      Object.defineProperty(window.navigator, 'standalone', {
        configurable: true,
        enumerable: false,
        writable: false,
        value: true,
      })
    } catch {
      void 0
    }
    const applySafeAreaFloor = () => {
      const root = document.documentElement
      if (!root || document.getElementById('verify-pwa-standalone-safe-area')) return
      const style = document.createElement('style')
      style.id = 'verify-pwa-standalone-safe-area'
      style.textContent = ':root { --safe-area-top: max(env(safe-area-inset-top, 0px), 47px); }'
      root.appendChild(style)
    }
    applySafeAreaFloor()
    document.addEventListener('DOMContentLoaded', applySafeAreaFloor)
  })
}

export function staffStoragePath() {
  return path.resolve(process.cwd(), INTEGRATION_STAFF_STORAGE_FILE)
}

export function clientStoragePath() {
  return path.resolve(process.cwd(), INTEGRATION_CLIENT_STORAGE_FILE)
}

export function routeSlug(route: string) {
  if (route === '/') return 'home'
  return route.replace(/^\//, '').replace(/\//g, '-')
}

export async function waitForPaintedPage(page: Page) {
  await page.locator('.site-shell').waitFor({ timeout: 20_000 })
  await page.waitForFunction(() => {
    const sheets = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    if (sheets.some((link) => link instanceof HTMLLinkElement && link.media === 'print')) return false
    const launch = document.documentElement.getAttribute('data-app-launch')
    const skip = document.documentElement.getAttribute('data-app-launch-skip')
    if (!skip && launch && launch !== 'done') return false
    const loading = document.querySelector('.delayed-loading.is-visible, .route-pending-skeleton, .site-main.is-route-pending')
    if (loading) return false
    const pendingSkeleton = document.querySelector('.site-main .skeleton-block, .site-main .skeleton-screen')
    if (pendingSkeleton) return false
    if (document.fonts && document.fonts.status !== 'loaded') return false
    const enter = document.querySelector('.page-enter')
    if (!(enter instanceof HTMLElement)) return false
    return getComputedStyle(enter).opacity === '1'
  }, { timeout: 20_000 })
}

export async function screenshotPage(page: Page, file: string) {
  ensureDir(path.dirname(file))
  await page.screenshot({ path: file, fullPage: false })
  return file
}

export async function meanAbsDiff(leftPath: string, rightPath: string) {
  const left = sharp(leftPath)
  const right = sharp(rightPath)
  const leftMeta = await left.metadata()
  const width = leftMeta.width || 0
  const height = leftMeta.height || 0
  const leftRaw = await left.ensureAlpha().raw().toBuffer()
  const rightRaw = await right.resize(width, height).ensureAlpha().raw().toBuffer()
  const length = Math.min(leftRaw.length, rightRaw.length)
  let sum = 0
  let over = 0
  const pixels = length / 4
  for (let i = 0; i < length; i += 4) {
    const dr = Math.abs((leftRaw[i] ?? 0) - (rightRaw[i] ?? 0))
    const dg = Math.abs((leftRaw[i + 1] ?? 0) - (rightRaw[i + 1] ?? 0))
    const db = Math.abs((leftRaw[i + 2] ?? 0) - (rightRaw[i + 2] ?? 0))
    const delta = (dr + dg + db) / 3
    sum += delta
    if (delta > 8) over += 1
  }
  return { mean: pixels ? sum / pixels : 0, overRatio: pixels ? over / pixels : 0, width, height }
}

export async function sampleRgb(file: string, x: number, y: number) {
  const image = sharp(file)
  const meta = await image.metadata()
  const width = meta.width || 1
  const height = meta.height || 1
  const px = Math.min(width - 1, Math.max(0, x))
  const py = Math.min(height - 1, Math.max(0, y))
  const raw = await image.extract({ left: px, top: py, width: 1, height: 1 }).raw().toBuffer()
  return { r: raw[0] ?? 0, g: raw[1] ?? 0, b: raw[2] ?? 0 }
}

export async function writeFrameStrip(files: string[], outFile: string) {
  if (!files.length) fail('No frames to stitch.')
  const images = await Promise.all(files.map(async (file) => sharp(file).resize({ height: 844 }).png().toBuffer()))
  const metas = await Promise.all(images.map((buffer) => sharp(buffer).metadata()))
  const widths = metas.map((meta) => meta.width || 390)
  const totalWidth = widths.reduce((sum, width) => sum + width, 0)
  const composites = images.map((input, index) => ({
    input,
    left: widths.slice(0, index).reduce((sum, width) => sum + width, 0),
    top: 0,
  }))
  ensureDir(path.dirname(outFile))
  await sharp({
    create: {
      width: totalWidth,
      height: 844,
      channels: 3,
      background: '#0B0A0C',
    },
  })
    .composite(composites)
    .png()
    .toFile(outFile)
  return outFile
}

export function writeJson(file: string, value: unknown) {
  ensureDir(path.dirname(file))
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
}

export async function firstPublishedLookbookSetId(base = VERIFY_BASE_URL): Promise<string> {
  const lookbook = (await fetch(`${base}/api/public/lookbook`).then((res) => res.json())) as {
    sets?: Array<{ id?: string | number }>
  }
  const setId = lookbook.sets?.[0]?.id
  if (setId == null || setId === '') fail('Lookbook fixture id was missing.')
  return String(setId)
}

export async function firstPublishedLookbookSetPath(base = VERIFY_BASE_URL): Promise<string> {
  return `/lookbook/${await firstPublishedLookbookSetId(base)}`
}

export async function readActiveScrollY(page: Page): Promise<number> {
  return page.evaluate(() => {
    const studio = document.documentElement.classList.contains('studio-app-shell')
    const root = document.querySelector('[data-scroll-root]')
    if (studio && root instanceof HTMLElement) return root.scrollTop
    return window.scrollY
  })
}

export async function scrollActiveTo(page: Page, top: number | 'bottom' | 'middle') {
  await page.evaluate((value) => {
    const studio = document.documentElement.classList.contains('studio-app-shell')
    const root = document.querySelector('[data-scroll-root]')
    if (studio && root instanceof HTMLElement) {
      const max = Math.max(0, root.scrollHeight - root.clientHeight)
      const next = value === 'bottom' ? max : value === 'middle' ? Math.round(max / 2) : value
      root.scrollTo(0, next)
      root.dispatchEvent(new Event('scroll'))
      return
    }
    const max = Math.max(
      0,
      Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight,
    )
    const next = value === 'bottom' ? max : value === 'middle' ? Math.round(max / 2) : value
    window.scrollTo(0, next)
    window.dispatchEvent(new Event('scroll'))
  }, top)
}
