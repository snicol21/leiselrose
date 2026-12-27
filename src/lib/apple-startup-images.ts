export const APPLE_STARTUP_IMAGE_BG = '#0B0A0C'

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
  { cssWidth: 402, cssHeight: 874, pixelRatio: 3, pixelWidth: 1206, pixelHeight: 2622, file: 'apple-splash-1206x2622.png' },
  { cssWidth: 393, cssHeight: 852, pixelRatio: 3, pixelWidth: 1179, pixelHeight: 2556, file: 'apple-splash-1179x2556.png' },
  { cssWidth: 390, cssHeight: 844, pixelRatio: 3, pixelWidth: 1170, pixelHeight: 2532, file: 'apple-splash-1170x2532.png' },
  { cssWidth: 375, cssHeight: 812, pixelRatio: 3, pixelWidth: 1125, pixelHeight: 2436, file: 'apple-splash-1125x2436.png' },
  { cssWidth: 375, cssHeight: 667, pixelRatio: 2, pixelWidth: 750, pixelHeight: 1334, file: 'apple-splash-750x1334.png' },
]

export function appleStartupImageMedia(screen: AppleStartupScreen): string {
  return `(device-width: ${screen.cssWidth}px) and (device-height: ${screen.cssHeight}px) and (-webkit-device-pixel-ratio: ${screen.pixelRatio}) and (orientation: portrait)`
}

export function appleStartupImages(): Array<{ url: string; media: string }> {
  return APPLE_STARTUP_SCREENS.map((screen) => ({
    url: `/splash/${screen.file}`,
    media: appleStartupImageMedia(screen),
  }))
}
