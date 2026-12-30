export type AppleStartupScreen = {
  cssWidth: number
  cssHeight: number
  pixelRatio: 2 | 3
  pixelWidth: number
  pixelHeight: number
  file: string
}

export const APPLE_STARTUP_SCREENS: AppleStartupScreen[] = [
  { cssWidth: 440, cssHeight: 956, pixelRatio: 3, pixelWidth: 1320, pixelHeight: 2868, file: 'apple-splash-1320x2868.png' },
  { cssWidth: 430, cssHeight: 932, pixelRatio: 3, pixelWidth: 1290, pixelHeight: 2796, file: 'apple-splash-1290x2796.png' },
  { cssWidth: 428, cssHeight: 926, pixelRatio: 3, pixelWidth: 1284, pixelHeight: 2778, file: 'apple-splash-1284x2778.png' },
  { cssWidth: 420, cssHeight: 912, pixelRatio: 3, pixelWidth: 1260, pixelHeight: 2736, file: 'apple-splash-1260x2736.png' },
  { cssWidth: 414, cssHeight: 896, pixelRatio: 3, pixelWidth: 1242, pixelHeight: 2688, file: 'apple-splash-1242x2688.png' },
  { cssWidth: 414, cssHeight: 896, pixelRatio: 2, pixelWidth: 828, pixelHeight: 1792, file: 'apple-splash-828x1792.png' },
  { cssWidth: 414, cssHeight: 736, pixelRatio: 3, pixelWidth: 1242, pixelHeight: 2208, file: 'apple-splash-1242x2208.png' },
  { cssWidth: 402, cssHeight: 874, pixelRatio: 3, pixelWidth: 1206, pixelHeight: 2622, file: 'apple-splash-1206x2622.png' },
  { cssWidth: 393, cssHeight: 852, pixelRatio: 3, pixelWidth: 1179, pixelHeight: 2556, file: 'apple-splash-1179x2556.png' },
  { cssWidth: 390, cssHeight: 844, pixelRatio: 3, pixelWidth: 1170, pixelHeight: 2532, file: 'apple-splash-1170x2532.png' },
  { cssWidth: 375, cssHeight: 812, pixelRatio: 3, pixelWidth: 1125, pixelHeight: 2436, file: 'apple-splash-1125x2436.png' },
  { cssWidth: 375, cssHeight: 667, pixelRatio: 2, pixelWidth: 750, pixelHeight: 1334, file: 'apple-splash-750x1334.png' },
  { cssWidth: 360, cssHeight: 780, pixelRatio: 3, pixelWidth: 1080, pixelHeight: 2340, file: 'apple-splash-1080x2340.png' },
]

function appleStartupLandscapeFile(screen: AppleStartupScreen): string {
  return `apple-splash-${screen.pixelHeight}x${screen.pixelWidth}.png`
}

export function appleStartupImageMedia(
  screen: AppleStartupScreen,
  orientation: 'portrait' | 'landscape' = 'portrait',
): string {
  return `(device-width: ${screen.cssWidth}px) and (device-height: ${screen.cssHeight}px) and (-webkit-device-pixel-ratio: ${screen.pixelRatio}) and (orientation: ${orientation})`
}

export function appleStartupImages(): Array<{ url: string; media: string }> {
  return APPLE_STARTUP_SCREENS.flatMap((screen) => [
    {
      url: `/splash/${screen.file}`,
      media: appleStartupImageMedia(screen, 'portrait'),
    },
    {
      url: `/splash/${appleStartupLandscapeFile(screen)}`,
      media: appleStartupImageMedia(screen, 'landscape'),
    },
  ])
}

export function appleStartupFileForScreen(
  cssWidth: number,
  cssHeight: number,
  pixelRatio: number,
): string {
  const exact = APPLE_STARTUP_SCREENS.find(
    (screen) =>
      screen.cssWidth === cssWidth &&
      screen.cssHeight === cssHeight &&
      screen.pixelRatio === pixelRatio,
  )
  if (exact) return exact.file

  const sameRatio = APPLE_STARTUP_SCREENS.filter((screen) => screen.pixelRatio === pixelRatio)
  const pool = sameRatio.length ? sameRatio : APPLE_STARTUP_SCREENS
  let best = pool[0]
  if (!best) throw new Error('No Apple startup image candidates')
  let bestScore = Number.POSITIVE_INFINITY
  for (const screen of pool) {
    const score =
      Math.abs(screen.cssWidth - cssWidth) * 4 + Math.abs(screen.cssHeight - cssHeight)
    if (score < bestScore) {
      best = screen
      bestScore = score
    }
  }
  return best.file
}
