import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.resolve(dirname, '../public')
const iconsDir = path.join(publicDir, 'icons')
const masterPath = path.join(iconsDir, 'icon-512.png')
const BG = '#0B0A0C'

function pngToIco(images) {
  const count = images.length
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(count, 4)
  let offset = 6 + 16 * count
  const entries = []
  for (const { png, size } of images) {
    const entry = Buffer.alloc(16)
    entry.writeUInt8(size === 256 ? 0 : size, 0)
    entry.writeUInt8(size === 256 ? 0 : size, 1)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(png.length, 8)
    entry.writeUInt32LE(offset, 12)
    entries.push(entry)
    offset += png.length
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.png)])
}

async function resizeMaster(size) {
  return sharp(masterPath)
    .resize(size, size, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .flatten({ background: BG })
    .png()
    .toBuffer()
}

await mkdir(iconsDir, { recursive: true })
const master = await readFile(masterPath)

const icon192 = await resizeMaster(192)
const icon180 = await resizeMaster(180)
const icon32 = await resizeMaster(32)
const icon16 = await resizeMaster(16)

const art = 389
const pad = Math.round((512 - art) / 2)
const artwork = await sharp(masterPath).resize(art, art, { fit: 'fill', kernel: sharp.kernel.lanczos3 }).png().toBuffer()
const maskable = await sharp({
  create: { width: 512, height: 512, channels: 3, background: BG },
})
  .composite([{ input: artwork, left: pad, top: pad }])
  .png()
  .toBuffer()

await writeFile(path.join(iconsDir, 'icon-192.png'), icon192)
await writeFile(path.join(publicDir, 'icon-192.png'), icon192)
await writeFile(path.join(publicDir, 'icon-512.png'), master)
await writeFile(path.join(publicDir, 'apple-touch-icon.png'), icon180)
await writeFile(path.join(iconsDir, 'icon-512-maskable.png'), maskable)
await writeFile(path.join(publicDir, 'icon-512-maskable.png'), maskable)
await writeFile(
  path.join(publicDir, 'favicon.ico'),
  pngToIco([
    { png: icon32, size: 32 },
    { png: icon16, size: 16 },
  ]),
)

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <image href="data:image/png;base64,${master.toString('base64')}" width="512" height="512"/>
</svg>
`
await writeFile(path.join(publicDir, 'favicon.svg'), faviconSvg)
console.log('Wrote Flowing Rose Vine icons from public/icons/icon-512.png')
