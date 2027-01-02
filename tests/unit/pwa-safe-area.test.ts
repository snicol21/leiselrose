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

function criticalWait() {
  return readFileSync(path.join(ROOT, 'src/components/CriticalLaunchHead.tsx'), 'utf8')
}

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
    expect(layout).toContain('<CriticalLaunchHead />')
    const critical = readFileSync(path.join(ROOT, 'src/components/CriticalLaunchHead.tsx'), 'utf8')
    expect(critical).toContain('html,body{background:#0B0A0C')
    expect(critical).toContain('.site-shell,.site-scroll,.site-header,.site-main,.page-enter{background:#0B0A0C')
    expect(critical).toContain('color-scheme')
    expect(critical).toContain('#0B0A0C')
    expect(critical).not.toContain('apple-mobile-web-app-status-bar-style')
    expect(critical).not.toContain('name="viewport"')
    expect(critical).not.toContain('theme-color')
    const home = readFileSync(path.join(ROOT, 'src/app/(frontend)/(home)/page.tsx'), 'utf8')
    expect(home).toContain('export const revalidate = 60')
    expect(home).not.toContain('getCurrentUser')
    expect(layout).toContain("statusBarStyle: 'black-translucent'")
    const manifest = readFileSync(path.join(ROOT, 'src/app/manifest.ts'), 'utf8')
    expect(manifest).toContain("start_url: '/'")
    const offline = readFileSync(path.join(ROOT, 'public/offline.html'), 'utf8')
    expect(offline).toContain('color-scheme')
    expect(offline).toContain('#0B0A0C')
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
    expect(images.length).toBe(APPLE_STARTUP_SCREENS.length * 2)

    const required = [
      [402, 874, 3, 1206, 2622],
      [440, 956, 3, 1320, 2868],
      [393, 852, 3, 1179, 2556],
      [430, 932, 3, 1290, 2796],
      [390, 844, 3, 1170, 2532],
      [428, 926, 3, 1284, 2778],
      [420, 912, 3, 1260, 2736],
      [375, 812, 3, 1125, 2436],
      [375, 667, 2, 750, 1334],
      [360, 780, 3, 1080, 2340],
      [414, 736, 3, 1242, 2208],
    ] as const

    for (const [cssWidth, cssHeight, pixelRatio, pixelWidth, pixelHeight] of required) {
      const screen = APPLE_STARTUP_SCREENS.find(
        (entry) =>
          entry.cssWidth === cssWidth &&
          entry.cssHeight === cssHeight &&
          entry.pixelRatio === pixelRatio,
      )
      expect(screen).toBeTruthy()
      if (!screen) throw new Error('Expected a matching startup screen')
      expect(screen.pixelWidth).toBe(pixelWidth)
      expect(screen.pixelHeight).toBe(pixelHeight)
      expect(appleStartupImageMedia(screen)).toBe(
        `(device-width: ${cssWidth}px) and (device-height: ${cssHeight}px) and (-webkit-device-pixel-ratio: ${pixelRatio}) and (orientation: portrait)`,
      )
      expect(appleStartupImageMedia(screen, 'landscape')).toBe(
        `(device-width: ${cssWidth}px) and (device-height: ${cssHeight}px) and (-webkit-device-pixel-ratio: ${pixelRatio}) and (orientation: landscape)`,
      )
    }

    for (const image of images) {
      const filePath = path.join(ROOT, 'public', image.url.replace(/^\//, ''))
      expect(existsSync(filePath)).toBe(true)
      expect(statSync(filePath).size).toBeGreaterThan(80)
      expect(statSync(filePath).size).toBeLessThan(80_000)
      const png = readFileSync(filePath)
      const pixelWidth = png.readUInt32BE(16)
      const pixelHeight = png.readUInt32BE(20)
      const match = image.url.match(/apple-splash-(\d+)x(\d+)\.png/)
      expect(match).toBeTruthy()
      if (!match?.[1] || !match[2]) throw new Error('Expected splash dimensions in the filename')
      expect(pixelWidth).toBe(Number(match[1]))
      expect(pixelHeight).toBe(Number(match[2]))
      expect(image.media.includes('orientation: portrait') || image.media.includes('orientation: landscape')).toBe(
        true,
      )
    }

    const generator = readFileSync(path.join(ROOT, 'scripts/generate-splash.mjs'), 'utf8')
    const launchMark = JSON.parse(readFileSync(path.join(ROOT, 'src/lib/launch-rose.json'), 'utf8'))
    expect(launchMark.viewBox).toBe('0 0 60 70')
    expect(launchMark.cssWidth).toBe(72)
    expect(launchMark.cssHeight).toBe(84)
    expect(launchMark.stroke).toBe('#F4B2A1')
    expect(launchMark.firstFrame).toHaveLength(6)
    expect(launchMark.openRose).toBe(
      'M30 30 c-4 -3 -1 -8 3 -6 c5 2 3 9 -3 10 c-7 1 -10 -8 -5 -12 c6 -5 16 -1 15 8 c-1 9 -12 12 -17 6',
    )
    expect(launchMark.firstFrame.find((path: { id: string }) => path.id === 'stem')?.d).toBe(
      'M30 41 C 30 50, 29 58, 30 66',
    )
    expect(launchMark.firstFrame.find((path: { id: string }) => path.id === 'leaf')?.d).toBe(
      'M30 54 q-9 -2 -12 -9 q9 0 12 9z',
    )
    expect(generator).toContain('src/lib/launch-rose.json')
    expect(generator).toContain('launchMarkSvg')
    expect(generator).toContain('launchMark.firstFrame')
    expect(generator).toContain('stem,leaf,budL,budR,budIn,budIn2')
    expect(generator).toContain('must not include the open rose, glow, or falling petal')
    expect(generator).toContain('background: BG')
    expect(generator).toContain('palette: false')
    expect(generator).toContain('removeAlpha()')
    expect(generator).toContain("toColourspace('srgb')")
    expect(generator).toContain('channels: 3')
    expect(launchMark.stemGlowLength).toBe(25.02)
    expect(launchMark.petalOriginX).toBe(37)
    expect(launchMark.petalOriginY).toBe(24)
    expect(generator).not.toContain('leisel-rose-wordmark')
    expect(generator).not.toContain('icon-512')
    expect(appleStartupFileForScreen(390, 844, 3)).toBe('apple-splash-1170x2532.png')
  })

  it('launches standalone with a plain overlay, an inline rose, and a fade that stays mounted', () => {
    const loader = readFileSync(path.join(ROOT, 'src/components/AppLaunchLoader.tsx'), 'utf8')
    const layout = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')
    const css = readFileSync(path.join(ROOT, 'src/components/rose-draw.css'), 'utf8')

    expect(loader).toContain("window.matchMedia('(display-mode: standalone)')")
    expect(loader).not.toContain('DelayedLoading')
    expect(loader).toContain('APP_LAUNCH_FADE_MS = 300')
    expect(loader).toContain('APP_LAUNCH_MIN_VISIBLE_MS = 2500')
    expect(loader).toContain('transitionend')
    expect(layout).toContain('app-launch-loader-boot')
    expect(layout).toContain('<LaunchBloom label="Opening Leisel Rose" />')
    expect(css).toContain('launch-stem-glow')
    expect(css).toContain('launch-petal-fall')
    expect(css).toContain('launch-open-rose-path')
    expect(css).toContain('visibility: hidden')
    expect(criticalWait()).toContain('1700')
    expect(criticalWait()).toContain('requestAnimationFrame')
    const critical = readFileSync(path.join(ROOT, 'src/components/CriticalLaunchHead.tsx'), 'utf8')
    expect(critical).toContain('launch-stem-glow')
    expect(critical).toContain('stroke-dashoffset:25.02')
    expect(critical).toContain('visibility:hidden')
    expect(critical).toContain('html[data-app-launch="1"] .site-shell')
    expect(critical).toContain('.sr-only{position:absolute;width:1px;height:1px')
    expect(critical).toContain('clip:rect(0,0,0,0)')
    expect(critical).toContain('.skip-link{position:fixed')
    expect(critical).toContain('clip-path:inset(50%)')
    expect(critical).toContain('.skip-link:focus-visible')
    expect(critical).toContain('--lr-launch-screen-height')
    expect(critical).toContain('screen.height')
    expect(critical).toContain('screenSize-innerSize<=120')
    expect(css).toContain("html[data-app-launch='1'] .site-shell")
    expect(readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')).toContain("statusBarStyle: 'black-translucent'")
    const bloom = readFileSync(path.join(ROOT, 'src/components/LaunchBloom.tsx'), 'utf8')
    expect(bloom).toContain('launch-petal-wrap')
    expect(bloom).toContain('strokeWidth={launchRose.strokeWidth}')
    expect(bloom).toContain('pathLength={1}')
    expect(css).not.toContain('stroke-width: 1.45')
    expect(css).toContain('transition: opacity 300ms ease')
    expect(layout).not.toContain('app-launch-splash')
    expect(layout).not.toContain('<img')
    expect(css).toContain('height: 100lvh')
    expect(css).toContain('min-height: 100lvh')
    expect(css).toContain('-webkit-fill-available')
    expect(css).toContain('@media (display-mode: standalone)')
    expect(css).toContain('data-app-launch-skip')
    expect(css).not.toContain('apple-splash-1170x2532.png')
    expect(layout).toContain("backgroundColor: '#0B0A0C'")
    expect(layout).not.toContain('opacity: 1')
  })
})
