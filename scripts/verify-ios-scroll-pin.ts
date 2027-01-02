import 'dotenv/config'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import {
  VERIFY_BASE_URL,
  fail,
  firstPublishedLookbookSetPath,
  waitForAppReady,
} from './verify-lib'
import {
  SCROLL_PIN_MEASURE_JS,
  scrollPinFailures,
  scrollPinRoutes,
  type ScrollPinBaseline,
  type ScrollPinReport,
  type ScrollPinRoute,
} from './scroll-pin-measure'

const SAMPLE_COUNT = 8
const ARTIFACT_DIR = process.env.IOS_SCROLL_PIN_ARTIFACT_DIR || path.join('test-results', 'ios-scroll-pin')

type WdioBrowser = {
  url: (url: string) => Promise<void>
  execute: (script: string | ((...args: never[]) => unknown), ...args: unknown[]) => Promise<unknown>
  getContext: () => Promise<string>
  getContexts: () => Promise<string[]>
  switchContext: (name: string) => Promise<void>
  pause: (ms: number) => Promise<void>
  deleteSession: () => Promise<void>
  touchAction?: unknown
  action: (type: string) => {
    move: (opts: { x: number; y: number }) => unknown
    down: () => unknown
    up: () => unknown
    pause?: (ms: number) => unknown
  }
  performActions: (actions: unknown) => Promise<void>
  releaseActions: () => Promise<void>
  getWindowSize: () => Promise<{ width: number; height: number }>
}

function artifactDir() {
  mkdirSync(ARTIFACT_DIR, { recursive: true })
  return ARTIFACT_DIR
}

function screenshot(name: string) {
  const file = path.join(artifactDir(), `${name}.png`)
  const result = spawnSync('xcrun', ['simctl', 'io', 'booted', 'screenshot', file], { encoding: 'utf8' })
  if (result.status !== 0) {
    fail(`simctl screenshot ${name} failed: ${result.stderr || result.stdout}`)
  }
  return file
}

async function loadRemote() {
  const moduleName = process.env.WDIO_MODULE || 'webdriverio'
  const loaded = (await import(moduleName)) as {
    remote: (opts: Record<string, unknown>) => Promise<WdioBrowser>
  }
  return loaded.remote
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(label)), ms)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function switchToWebview(browser: WdioBrowser) {
  const started = Date.now()
  while (Date.now() - started < 30_000) {
    const contexts = await withTimeout(browser.getContexts(), 8_000, 'Safari getContexts timed out.')
    console.log(`contexts=${contexts.join(',')}`)
    const webview = contexts.find((name) => name.includes('WEBVIEW'))
    if (webview) {
      await withTimeout(browser.switchContext(webview), 8_000, 'Safari switchContext timed out.')
      return
    }
    await browser.pause(400)
  }
  fail('Safari webview was missing.')
}

async function measure(browser: WdioBrowser): Promise<ScrollPinReport> {
  return (await browser.execute(`return ${SCROLL_PIN_MEASURE_JS}`)) as ScrollPinReport
}

async function waitForPaint(browser: WdioBrowser) {
  const started = Date.now()
  while (Date.now() - started < 25_000) {
    const ready = (await withTimeout(
      browser.execute(`
      const shell = document.querySelector('.site-shell')
      if (!shell) return false
      const sheets = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      if (sheets.some((link) => link.media === 'print')) return false
      const launch = document.documentElement.getAttribute('data-app-launch')
      const skip = document.documentElement.getAttribute('data-app-launch-skip')
      if (!skip && launch && launch !== 'done') return false
      if (document.querySelector('.delayed-loading.is-visible, .route-pending-skeleton, .site-main.is-route-pending')) return false
      return true
    `),
      8_000,
      'Safari paint probe timed out.',
    )) as boolean
    if (ready) return
    await browser.pause(250)
  }
  fail('Simulator Safari did not paint the shared shell.')
}

async function staffLogin(browser: WdioBrowser) {
  await browser.execute(`
    window.__scrollPinLogin = 'pending'
    fetch('/api/test/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ as: 'staff' }),
      credentials: 'include',
    }).then((response) => {
      window.__scrollPinLogin = response.ok ? 'ok' : 'fail'
    }).catch(() => {
      window.__scrollPinLogin = 'fail'
    })
  `)
  const started = Date.now()
  while (Date.now() - started < 10_000) {
    const state = (await browser.execute('return window.__scrollPinLogin')) as string
    if (state === 'ok') return
    if (state === 'fail') fail('Simulator test login as staff failed.')
    await browser.pause(150)
  }
  fail('Simulator test login as staff timed out.')
}

async function flick(browser: WdioBrowser) {
  const size = await browser.getWindowSize()
  const x = Math.round(size.width / 2)
  const startY = Math.round(size.height * 0.72)
  const endY = Math.round(size.height * 0.32)
  await browser.performActions([
    {
      type: 'pointer',
      id: 'finger1',
      parameters: { pointerType: 'touch' },
      actions: [
        { type: 'pointerMove', duration: 0, x, y: startY },
        { type: 'pointerDown', button: 0 },
        { type: 'pointerMove', duration: 180, x, y: endY },
        { type: 'pointerUp', button: 0 },
      ],
    },
  ])
  await browser.releaseActions()
  await browser.execute(`
    const studio = document.documentElement.classList.contains('studio-app-shell')
    const root = document.querySelector('[data-scroll-root]')
    if (studio && root instanceof HTMLElement) {
      const max = Math.max(0, root.scrollHeight - root.clientHeight)
      root.scrollTo({ top: Math.round(Math.min(max, root.scrollTop + 520)), behavior: 'smooth' })
      return
    }
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    window.scrollTo({ top: Math.round(Math.min(max, window.scrollY + 520)), behavior: 'smooth' })
  `)
}

async function sampleRoute(browser: WdioBrowser, spec: ScrollPinRoute, baseline: ScrollPinBaseline) {
  const label = spec.path === '/' ? 'home' : spec.path.replace(/\//g, '-').replace(/^-/, '')
  await flick(browser)
  for (let index = 0; index < SAMPLE_COUNT; index += 1) {
    const report = await measure(browser)
    const failures = scrollPinFailures(report, baseline, `${spec.path} sample ${index + 1}`)
    if (index === 2) screenshot(`${label}-mid-scroll`)
    if (failures.length) {
      screenshot(`${label}-fail`)
      fail(failures.join(' '))
    }
    await browser.pause(50)
  }
  await browser.pause(180)
  const after = await measure(browser)
  const afterFailures = scrollPinFailures(after, baseline, `${spec.path} after scroll`)
  if (afterFailures.length) {
    screenshot(`${label}-fail-after`)
    fail(afterFailures.join(' '))
  }
  console.log(`${spec.path} simulator samples ok scrollY=${after.scrollY}`)
}

async function openAndPin(browser: WdioBrowser, spec: ScrollPinRoute) {
  await browser.url(`${VERIFY_BASE_URL}${spec.path}`)
  await switchToWebview(browser)
  await waitForPaint(browser)
  if (spec.staff) {
    const pathName = (await browser.execute('return location.pathname')) as string
    if (pathName.startsWith('/login')) {
      await staffLogin(browser)
      await browser.url(`${VERIFY_BASE_URL}${spec.path}`)
      await switchToWebview(browser)
      await waitForPaint(browser)
    }
  }
  await browser.execute(
    `(() => {
      const studio = document.documentElement.classList.contains('studio-app-shell')
      const root = document.querySelector('[data-scroll-root]')
      if (studio && root instanceof HTMLElement) {
        root.scrollTo(0, Math.min(520, Math.max(0, root.scrollHeight - root.clientHeight)))
        return
      }
      window.scrollTo(0, Math.min(520, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)))
    })()`,
  )
  await browser.pause(280)
  const primed = await measure(browser)
  const baseline: ScrollPinBaseline = {
    studio: spec.studio,
    backGap: primed.backGap,
    topGap: primed.topGap,
  }
  if (spec.studio) {
    const failures = scrollPinFailures(primed, baseline, `${spec.path} primed`)
    if (failures.length) {
      screenshot(`${spec.path.replace(/\//g, '-')}-fail-primed`)
      fail(failures.join(' '))
    }
  }
  await browser.execute(`(() => {
    const studio = document.documentElement.classList.contains('studio-app-shell')
    const root = document.querySelector('[data-scroll-root]')
    if (studio && root instanceof HTMLElement) {
      root.scrollTo(0, 0)
      return
    }
    window.scrollTo(0, 0)
  })()`)
  await browser.pause(80)
  await sampleRoute(browser, spec, baseline)
}

async function main() {
  const started = Date.now()
  console.log('waiting for app')
  await waitForAppReady()
  console.log('app ready')
  if (!existsSync('/usr/bin/xcrun') && spawnSync('xcrun', ['simctl', 'help'], { encoding: 'utf8' }).status !== 0) {
    fail('xcrun simctl is required for the iOS Simulator scroll pin check.')
  }
  const routes = scrollPinRoutes(await firstPublishedLookbookSetPath())
  console.log(`routes=${routes.map((route) => route.path).join(',')}`)

  const remote = await loadRemote()
  console.log('creating safari session')
  const deviceName = process.env.IOS_DEVICE_NAME || 'iPhone 16'
  const platformVersion = process.env.IOS_PLATFORM_VERSION || ''
  const udid = process.env.IOS_SIMULATOR_UDID || ''
  const browser = await remote({
    hostname: '127.0.0.1',
    port: Number(process.env.APPIUM_PORT || 4723),
    path: '/',
    logLevel: 'error',
    connectionRetryCount: 0,
    connectionRetryTimeout: 90000,
    capabilities: {
      platformName: 'iOS',
      browserName: 'Safari',
      'appium:automationName': 'XCUITest',
      'appium:deviceName': deviceName,
      ...(platformVersion ? { 'appium:platformVersion': platformVersion } : {}),
      ...(udid ? { 'appium:udid': udid } : {}),
      'appium:safariInitialUrl': VERIFY_BASE_URL,
      'appium:includeSafariInWebviews': true,
      'appium:webviewConnectTimeout': 30000,
      'appium:newCommandTimeout': 240,
      'appium:wdaLaunchTimeout': 180000,
      'appium:wdaConnectionTimeout': 180000,
      'appium:usePreinstalledWDA': Boolean(process.env.PREBUILT_WDA_PATH),
      'appium:prebuiltWDAPath': process.env.PREBUILT_WDA_PATH || undefined,
      'appium:usePrebuiltWDA': process.env.WDA_PREBUILT === 'true',
      'appium:derivedDataPath': process.env.WDA_DERIVED_DATA || undefined,
      'appium:noReset': true,
    },
  })

  try {
    console.log('safari session ready')
    await withTimeout(browser.url(VERIFY_BASE_URL), 20_000, 'Safari navigation timed out.')
    await switchToWebview(browser)
    await waitForPaint(browser)
    await staffLogin(browser)
    for (const route of routes) {
      console.log(`driving ${route.path}`)
      await openAndPin(browser, route)
    }
    screenshot('ios-scroll-pin-done')
  } finally {
    await browser.deleteSession()
  }

  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  console.log(`verify:ios-scroll-pin finished in ${seconds}s`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
