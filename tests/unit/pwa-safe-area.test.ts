import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  APPLE_STARTUP_SCREENS,
  appleStartupFileForScreen,
  appleStartupImageMedia,
  appleStartupImages,
} from '../../src/lib/apple-startup-images'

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
      expect(statSync(filePath).size).toBeGreaterThan(80)
      expect(statSync(filePath).size).toBeLessThan(40_000)
      expect(image.media).toContain('orientation: portrait')
    }

    const generator = readFileSync(path.join(ROOT, 'scripts/generate-splash.mjs'), 'utf8')
    expect(generator).toContain("background: BG")
    expect(generator).not.toContain('leisel-rose-wordmark')
    expect(appleStartupFileForScreen(390, 844, 3)).toBe('apple-splash-1170x2532.png')
  })

  it('launches standalone with a plain overlay, an inline rose, and a fade that stays mounted', () => {
    const loader = readFileSync(path.join(ROOT, 'src/components/AppLaunchLoader.tsx'), 'utf8')
    const layout = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')
    const css = readFileSync(path.join(ROOT, 'src/components/rose-draw.css'), 'utf8')

    expect(loader).toContain("window.matchMedia('(display-mode: standalone)')")
    expect(loader).not.toContain('DelayedLoading')
    expect(loader).toContain('APP_LAUNCH_FADE_MS = 250')
    expect(loader).toContain('APP_LAUNCH_MIN_VISIBLE_MS = 900')
    expect(loader).toContain('transitionend')
    expect(layout).toContain('app-launch-loader-boot')
    expect(layout).toContain('<RoseLoader label="Opening Leisel Rose" />')
    expect(layout).not.toContain('app-launch-splash')
    expect(layout).not.toContain('<img')
    expect(css).toContain('height: 100dvh')
    expect(css).toContain('min-height: 100lvh')
    expect(css).toContain('-webkit-fill-available')
    expect(css).toContain('transition: opacity 250ms ease')
    expect(css).not.toContain('apple-splash-1170x2532.png')
  })
})
