import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import {
  APPLE_STARTUP_SCREENS,
  appleStartupImageMedia,
  appleStartupImages,
} from '../../src/lib/apple-startup-images'
import {
  PWA_SPLASH_CRITICAL_CSS,
  PWA_SPLASH_DISMISS_MS,
  PWA_SPLASH_FADE_MS,
  PWA_SPLASH_HOLD_MS,
  PWA_SPLASH_SCRIPT,
  PWA_SPLASH_SESSION_KEY,
  PWA_SPLASH_WORDMARK_HEIGHT_RATIO,
  PWA_SPLASH_WORDMARK_WIDTH_RATIO,
} from '../../src/lib/pwa-splash'

const ROOT = path.resolve(__dirname, '../..')

describe('PWA first paint chrome', () => {
  it('keeps the document background dark and header offset on a CSS safe-area token', () => {
    const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
    const layout = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')

    expect(css).toContain('background-color: #0b0a0c')
    expect(css).toContain('--safe-area-top: env(safe-area-inset-top, 0px)')
    expect(css).toContain('padding-top: var(--safe-area-top)')
    expect(css).toContain('@media (display-mode: standalone) and (orientation: portrait) and (max-width: 767px)')
    expect(layout).toContain("backgroundColor: '#0B0A0C'")
    expect(layout).toContain("viewportFit: 'cover'")
    expect(layout).toContain("themeColor: '#0B0A0C'")
    expect(layout).toContain("statusBarStyle: 'black-translucent'")
    expect(layout).toContain('startupImage: appleStartupImages()')
  })

  it('pins standalone portrait safe-area floors to exact iPhone sizes', () => {
    const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

    expect(css).toContain('(max-height: 736px)')
    expect(css).toContain('--safe-area-top: max(env(safe-area-inset-top, 0px), 20px)')

    const floors: Array<[string, string, string]> = [
      ['375px', '812px', '44px'],
      ['414px', '896px', '48px'],
      ['390px', '844px', '47px'],
      ['428px', '926px', '47px'],
      ['393px', '852px', '59px'],
      ['430px', '932px', '59px'],
      ['402px', '874px', '62px'],
      ['440px', '956px', '62px'],
      ['420px', '912px', '68px'],
    ]

    for (const [width, height, inset] of floors) {
      expect(css).toContain(`(device-width: ${width}) and (device-height: ${height})`)
      expect(css).toContain(`(width: ${width}) and (height: ${height})`)
      expect(css).toContain(`--safe-area-top: max(env(safe-area-inset-top, 0px), ${inset})`)
    }

    expect(css).not.toContain('(min-height: 874px)')
    expect(css).not.toContain('(min-height: 852px)')
  })

  it('locks header row and wordmark boxes so the top bar cannot shift on decode', () => {
    const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
    const header = readFileSync(path.join(ROOT, 'src/components/SiteHeaderClient.tsx'), 'utf8')
    const logo = readFileSync(path.join(ROOT, 'src/components/Logo.tsx'), 'utf8')

    expect(css).toContain('--header-logo-width: 168px')
    expect(css).toContain('--header-logo-height: calc(var(--header-logo-width) * 320 / 825)')
    expect(css).toContain('--header-row-height: calc(24px + max(var(--tap), var(--header-logo-height)))')
    expect(css).toContain('height: var(--header-row-height)')
    expect(css).toContain('min-height: var(--header-row-height)')
    expect(css).toContain('.lr-logo-nav {\n  width: var(--header-logo-width);\n  height: var(--header-logo-height);')
    expect(css).toContain('flex-shrink: 0')
    expect(css).toContain('aspect-ratio: 825 / 320')
    expect(css).toContain('.site-header .nav-link,')
    expect(css).toContain('white-space: nowrap')
    expect(css).toContain('--header-logo-width: 118px')
    expect(header).toContain('className="site-header-logo"')
    expect(header).toContain('Lookbook')
    expect(header).toContain('Menu')
    expect(logo).toContain('width={825}')
    expect(logo).toContain('height={320}')
  })

  it('registers apple-touch-startup-image media queries for modern iPhone portraits', () => {
    const images = appleStartupImages()
    expect(images.length).toBe(APPLE_STARTUP_SCREENS.length)

    const required = [
      [402, 874, 3, 1206, 2622],
      [440, 956, 3, 1320, 2868],
      [393, 852, 3, 1179, 2556],
      [430, 932, 3, 1290, 2796],
      [390, 844, 3, 1170, 2532],
      [428, 926, 3, 1284, 2778],
      [375, 812, 3, 1125, 2436],
      [375, 667, 2, 750, 1334],
    ] as const

    for (const [cssWidth, cssHeight, pixelRatio, pixelWidth, pixelHeight] of required) {
      const screen = APPLE_STARTUP_SCREENS.find(
        (entry) =>
          entry.cssWidth === cssWidth &&
          entry.cssHeight === cssHeight &&
          entry.pixelRatio === pixelRatio,
      )
      expect(screen).toBeTruthy()
      expect(screen?.pixelWidth).toBe(pixelWidth)
      expect(screen?.pixelHeight).toBe(pixelHeight)
      expect(appleStartupImageMedia(screen!)).toBe(
        `(device-width: ${cssWidth}px) and (device-height: ${cssHeight}px) and (-webkit-device-pixel-ratio: ${pixelRatio}) and (orientation: portrait)`,
      )
    }

    for (const image of images) {
      const filePath = path.join(ROOT, 'public', image.url.replace(/^\//, ''))
      expect(existsSync(filePath)).toBe(true)
      expect(statSync(filePath).size).toBeGreaterThan(1000)
      expect(statSync(filePath).size).toBeLessThan(40_000)
      expect(image.media).toContain('orientation: portrait')
    }
  })
})

type SplashTimer = { fn: () => void; ms: number }

function runPwaSplashScript(options: {
  standalone?: boolean
  iosStandalone?: boolean
  reduceMotion?: boolean
  seen?: boolean
}) {
  const timers: SplashTimer[] = []
  const store = new Map<string, string>()
  if (options.seen) store.set(PWA_SPLASH_SESSION_KEY, '1')
  const documentElement = { dataset: {} as Record<string, string> }
  const context = {
    window: {
      matchMedia: (query: string) => ({
        matches: query.includes('display-mode: standalone')
          ? Boolean(options.standalone)
          : query.includes('prefers-reduced-motion: reduce')
            ? Boolean(options.reduceMotion)
            : false,
      }),
      navigator: { standalone: Boolean(options.iosStandalone) },
      setTimeout: (fn: () => void, ms: number) => {
        timers.push({ fn, ms })
        return timers.length
      },
    },
    document: { documentElement },
    sessionStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
    },
  }
  vm.runInNewContext(PWA_SPLASH_SCRIPT, context)
  return { documentElement, store, timers }
}

describe('PWA cold launch splash handoff', () => {
  it('matches the native splash wordmark ratios and stays hidden by default', () => {
    const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
    const layout = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')
    const overlay = readFileSync(path.join(ROOT, 'src/components/PwaSplashOverlay.tsx'), 'utf8')
    const script = readFileSync(path.join(ROOT, 'src/components/PwaSplashScript.tsx'), 'utf8')
    const generator = readFileSync(path.join(ROOT, 'scripts/generate-splash.mjs'), 'utf8')

    expect(PWA_SPLASH_WORDMARK_WIDTH_RATIO).toBe(0.62)
    expect(PWA_SPLASH_WORDMARK_HEIGHT_RATIO).toBe(0.22)
    expect(generator).toContain('pixelWidth * 0.62')
    expect(generator).toContain('pixelHeight * 0.22')
    const splashRule = css.match(/\.pwa-splash \{[\s\S]*?\n\}/)?.[0] ?? ''
    const splashMarkRule = css.match(/\.pwa-splash-mark \{[\s\S]*?\n\}/)?.[0] ?? ''
    expect(splashMarkRule).toContain('width: min(62vw, calc(22vh * 825 / 320))')
    expect(splashMarkRule).toContain('width: min(62vw, calc(22lvh * 825 / 320))')
    expect(splashRule).toContain('display: none;')
    expect(splashRule).toContain('position: fixed;')
    expect(splashRule).toContain('top: 0;')
    expect(splashRule).toContain('left: 0;')
    expect(splashRule).toContain('width: 100vw;')
    expect(splashRule).toContain('height: 100vh;')
    expect(splashRule).toContain('height: 100lvh;')
    expect(splashRule).toContain('min-height: 100vh;')
    expect(splashRule).toContain('min-height: 100lvh;')
    expect(splashRule).not.toContain('inset: 0;')
    expect(css).toContain('background: #0B0A0C')
    expect(css).toContain('z-index: 9999')
    expect(css).toContain('html[data-pwa-splash="hold"] .pwa-splash')
    expect(css).toContain('html[data-pwa-splash="fade"] .pwa-splash')
    expect(css).toContain('transition: opacity 380ms cubic-bezier(0.22, 1, 0.36, 1)')
    expect(PWA_SPLASH_CRITICAL_CSS).toContain('height:100lvh')
    expect(PWA_SPLASH_CRITICAL_CSS).toContain('min-height:100lvh')
    expect(PWA_SPLASH_CRITICAL_CSS).toContain('22lvh')
    expect(PWA_SPLASH_CRITICAL_CSS).toContain('html[data-pwa-splash="hold"] .pwa-splash')
    expect(PWA_SPLASH_CRITICAL_CSS).toContain('.pwa-splash-mark')
    expect(layout).toContain('<PwaSplashOverlay />')
    expect(layout).toContain('<PwaSplashScript />')
    expect(overlay).toContain('aria-hidden="true"')
    expect(overlay).toContain('/brand/leisel-rose-wordmark.png')
    expect(overlay).toContain('fetchPriority="high"')
    expect(overlay).toContain('loading="eager"')
    expect(script).toContain('useServerInsertedHTML')
    expect(script).toContain('useRef')
    expect(script).toContain('PWA_SPLASH_CRITICAL_CSS')
    expect(script).toContain('lr-pwa-splash-css')
    expect(script).toContain('rel="preload"')
    expect(script).toContain('as="image"')
    expect(script).toContain('/brand/leisel-rose-wordmark.png')
    expect(script).toContain('fetchPriority="high"')
    expect(PWA_SPLASH_HOLD_MS).toBe(900)
    expect(PWA_SPLASH_FADE_MS).toBe(380)
    expect(PWA_SPLASH_DISMISS_MS).toBe(420)
  })

  it('activates only for a standalone cold launch and records the session key', () => {
    const browser = runPwaSplashScript({ standalone: false, iosStandalone: false })
    expect(browser.documentElement.dataset.pwaSplash).toBeUndefined()
    expect(browser.store.get(PWA_SPLASH_SESSION_KEY)).toBeUndefined()
    expect(browser.timers).toHaveLength(0)

    const cold = runPwaSplashScript({ standalone: true })
    expect(cold.documentElement.dataset.pwaSplash).toBe('hold')
    expect(cold.store.get(PWA_SPLASH_SESSION_KEY)).toBe('1')
    expect(cold.timers.map((timer) => timer.ms)).toEqual([900])

    const ios = runPwaSplashScript({ iosStandalone: true })
    expect(ios.documentElement.dataset.pwaSplash).toBe('hold')
  })

  it('skips the overlay after the session key is set and when reduced motion matches', () => {
    const seen = runPwaSplashScript({ standalone: true, seen: true })
    expect(seen.documentElement.dataset.pwaSplash).toBeUndefined()
    expect(seen.timers).toHaveLength(0)

    const reduced = runPwaSplashScript({ standalone: true, reduceMotion: true })
    expect(reduced.documentElement.dataset.pwaSplash).toBeUndefined()
    expect(reduced.store.get(PWA_SPLASH_SESSION_KEY)).toBeUndefined()
    expect(reduced.timers).toHaveLength(0)
  })

  it('dismisses from the inline timers even if React never hydrates', () => {
    const launch = runPwaSplashScript({ standalone: true })
    expect(launch.documentElement.dataset.pwaSplash).toBe('hold')

    launch.timers[0]?.fn()
    expect(launch.documentElement.dataset.pwaSplash).toBe('fade')
    expect(launch.timers.map((timer) => timer.ms)).toEqual([900, 420])

    launch.timers[1]?.fn()
    expect(launch.documentElement.dataset.pwaSplash).toBeUndefined()
  })
})
