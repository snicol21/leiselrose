import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.resolve(dirname, '../public')
const iconSvg = await readFile(path.resolve(dirname, 'icon-source.svg'))
const faviconSvg = await readFile(path.join(publicDir, 'favicon.svg'))

function pngToIco(png, size) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(1, 4)
  const entry = Buffer.alloc(16)
  entry.writeUInt8(size === 256 ? 0 : size, 0)
  entry.writeUInt8(size === 256 ? 0 : size, 1)
  entry.writeUInt16LE(1, 4)
  entry.writeUInt16LE(32, 6)
  entry.writeUInt32LE(png.length, 8)
  entry.writeUInt32LE(22, 12)
  return Buffer.concat([header, entry, png])
}

async function writePng(filename, svg, size) {
  const png = await sharp(svg).resize(size, size).png().toBuffer()
  await writeFile(path.join(publicDir, filename), png)
  return png
}

async function writeMaskable() {
  const artwork = await sharp(iconSvg).resize(368, 368).png().toBuffer()
  const png = await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: '#0B0A0C',
    },
  })
    .composite([{ input: artwork, left: 72, top: 72 }])
    .png()
    .toBuffer()
  await writeFile(path.join(publicDir, 'icon-512-maskable.png'), png)
}

await writePng('icon-192.png', iconSvg, 192)
await writePng('icon-512.png', iconSvg, 512)
await writePng('apple-touch-icon.png', iconSvg, 180)
await writeMaskable()
const fav32 = await sharp(faviconSvg).resize(32, 32).png().toBuffer()
await writeFile(path.join(publicDir, 'favicon.ico'), pngToIco(fav32, 32))
console.log('Wrote Concept 4 icons to public/')
