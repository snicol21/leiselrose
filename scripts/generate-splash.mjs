import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.resolve(dirname, '../public')
const splashDir = path.join(publicDir, 'splash')
const wordmarkPath = path.join(publicDir, 'brand/leisel-rose-wordmark.png')
const BG = { r: 11, g: 10, b: 12, alpha: 1 }

const SCREENS = [
  { pixelWidth: 1320, pixelHeight: 2868, file: 'apple-splash-1320x2868.png' },
  { pixelWidth: 1290, pixelHeight: 2796, file: 'apple-splash-1290x2796.png' },
  { pixelWidth: 1284, pixelHeight: 2778, file: 'apple-splash-1284x2778.png' },
  { pixelWidth: 1260, pixelHeight: 2736, file: 'apple-splash-1260x2736.png' },
  { pixelWidth: 1242, pixelHeight: 2688, file: 'apple-splash-1242x2688.png' },
  { pixelWidth: 828, pixelHeight: 1792, file: 'apple-splash-828x1792.png' },
  { pixelWidth: 1206, pixelHeight: 2622, file: 'apple-splash-1206x2622.png' },
  { pixelWidth: 1179, pixelHeight: 2556, file: 'apple-splash-1179x2556.png' },
  { pixelWidth: 1170, pixelHeight: 2532, file: 'apple-splash-1170x2532.png' },
  { pixelWidth: 1125, pixelHeight: 2436, file: 'apple-splash-1125x2436.png' },
  { pixelWidth: 750, pixelHeight: 1334, file: 'apple-splash-750x1334.png' },
]

function wordmarkBox(pixelWidth, pixelHeight) {
  const maxWidth = Math.round(pixelWidth * 0.62)
  const maxHeight = Math.round(pixelHeight * 0.22)
  const scale = Math.min(maxWidth / 825, maxHeight / 320)
  const width = Math.max(1, Math.round(825 * scale))
  const height = Math.max(1, Math.round(320 * scale))
  return {
    width,
    height,
    left: Math.round((pixelWidth - width) / 2),
    top: Math.round((pixelHeight - height) / 2),
  }
}

await mkdir(splashDir, { recursive: true })

for (const screen of SCREENS) {
  const box = wordmarkBox(screen.pixelWidth, screen.pixelHeight)
  const wordmark = await sharp(wordmarkPath)
    .resize(box.width, box.height, {
      fit: 'fill',
      kernel: sharp.kernel.lanczos3,
    })
    .png()
    .toBuffer()

  const png = await sharp({
    create: {
      width: screen.pixelWidth,
      height: screen.pixelHeight,
      channels: 4,
      background: BG,
    },
  })
    .composite([{ input: wordmark, left: box.left, top: box.top }])
    .png({
      palette: true,
      colours: 64,
      dither: 0,
      compressionLevel: 9,
      effort: 10,
    })
    .toBuffer()

  const outPath = path.join(splashDir, screen.file)
  await writeFile(outPath, png)
  const meta = await sharp(png).metadata()
  console.log(`${screen.file} ${meta.width}x${meta.height} ${png.length} bytes`)
}
