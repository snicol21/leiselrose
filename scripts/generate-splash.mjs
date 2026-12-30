import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(dirname, '..')
const publicDir = path.join(rootDir, 'public')
const splashDir = path.join(publicDir, 'splash')
const launchMark = JSON.parse(await readFile(path.join(rootDir, 'src/lib/launch-rose.json'), 'utf8'))
const BG = { r: 11, g: 10, b: 12 }

const SCREENS = [
  { cssWidth: 440, cssHeight: 956, pixelRatio: 3, pixelWidth: 1320, pixelHeight: 2868 },
  { cssWidth: 430, cssHeight: 932, pixelRatio: 3, pixelWidth: 1290, pixelHeight: 2796 },
  { cssWidth: 428, cssHeight: 926, pixelRatio: 3, pixelWidth: 1284, pixelHeight: 2778 },
  { cssWidth: 420, cssHeight: 912, pixelRatio: 3, pixelWidth: 1260, pixelHeight: 2736 },
  { cssWidth: 414, cssHeight: 896, pixelRatio: 3, pixelWidth: 1242, pixelHeight: 2688 },
  { cssWidth: 414, cssHeight: 896, pixelRatio: 2, pixelWidth: 828, pixelHeight: 1792 },
  { cssWidth: 414, cssHeight: 736, pixelRatio: 3, pixelWidth: 1242, pixelHeight: 2208 },
  { cssWidth: 402, cssHeight: 874, pixelRatio: 3, pixelWidth: 1206, pixelHeight: 2622 },
  { cssWidth: 393, cssHeight: 852, pixelRatio: 3, pixelWidth: 1179, pixelHeight: 2556 },
  { cssWidth: 390, cssHeight: 844, pixelRatio: 3, pixelWidth: 1170, pixelHeight: 2532 },
  { cssWidth: 375, cssHeight: 812, pixelRatio: 3, pixelWidth: 1125, pixelHeight: 2436 },
  { cssWidth: 375, cssHeight: 667, pixelRatio: 2, pixelWidth: 750, pixelHeight: 1334 },
  { cssWidth: 360, cssHeight: 780, pixelRatio: 3, pixelWidth: 1080, pixelHeight: 2340 },
]

function launchMarkSvg(pixelWidth, pixelHeight) {
  const firstFrameIds = launchMark.firstFrame.map((entry) => entry.id)
  if (firstFrameIds.join(',') !== 'stem,leaf,budL,budR,budIn,budIn2') {
    throw new Error('Splash first frame must be stem, leaf, and closed bud only')
  }
  const paths = launchMark.firstFrame
    .map(
      (entry) =>
        `<path d="${entry.d}" fill="none" stroke="${launchMark.stroke}" stroke-width="${launchMark.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`,
    )
    .join('')
  if (paths.includes(launchMark.petal) || paths.includes(launchMark.openRose) || paths.includes(launchMark.stemGlow)) {
    throw new Error('Splash first frame must not include the open rose, glow, or falling petal')
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelWidth}" height="${pixelHeight}" viewBox="${launchMark.viewBox}">${paths}</svg>`
}

await mkdir(splashDir, { recursive: true })

async function writeSplash(pixelWidth, pixelHeight, pixelRatio) {
  const file = `apple-splash-${pixelWidth}x${pixelHeight}.png`
  const markWidth = Math.round(launchMark.cssWidth * pixelRatio)
  const markHeight = Math.round(launchMark.cssHeight * pixelRatio)
  const mark = await sharp(Buffer.from(launchMarkSvg(markWidth, markHeight)), { density: 72 })
    .resize(markWidth, markHeight, { fit: 'fill', kernel: 'lanczos3' })
    .toColourspace('srgb')
    .ensureAlpha()
    .png()
    .toBuffer()
  const png = await sharp({
    create: {
      width: pixelWidth,
      height: pixelHeight,
      channels: 3,
      background: BG,
    },
  })
    .composite([
      {
        input: mark,
        left: Math.round((pixelWidth - markWidth) / 2),
        top: Math.round((pixelHeight - markHeight) / 2),
      },
    ])
    .toColourspace('srgb')
    .removeAlpha()
    .png({
      palette: false,
      compressionLevel: 9,
      effort: 10,
    })
    .withMetadata({ density: 72 })
    .toBuffer()

  const outPath = path.join(splashDir, file)
  await writeFile(outPath, png)
  const meta = await sharp(png).metadata()
  console.log(`${file} ${meta.width}x${meta.height} ${png.length} bytes`)
}

for (const screen of SCREENS) {
  await writeSplash(screen.pixelWidth, screen.pixelHeight, screen.pixelRatio)
  await writeSplash(screen.pixelHeight, screen.pixelWidth, screen.pixelRatio)
}
