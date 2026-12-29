#!/usr/bin/env node
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(dirname, '..')
const masterPath = path.join(root, 'public/icons/icon-512.png')
const outPath = path.join(root, 'public/leisel-rose.vcf')

const PHOTO_SIZE = 128
const JPEG_QUALITY = 72

function foldVcardLine(line) {
  if (line.length <= 75) return line
  const parts = [line.slice(0, 75)]
  let offset = 75
  while (offset < line.length) {
    parts.push(` ${line.slice(offset, offset + 74)}`)
    offset += 74
  }
  return parts.join('\r\n')
}

function vcardDocument(photoBase64) {
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'N:Leisel Rose Nails;;;;',
    'FN:Leisel Rose Nails',
    'ORG:Leisel Rose Nails',
    'X-ABShowAs:COMPANY',
    'TEL;TYPE=CELL:+18557746139',
    'URL:https://leiselrose.com',
    'NOTE:Nail art studio',
    `PHOTO;ENCODING=b;TYPE=JPEG:${photoBase64}`,
    'END:VCARD',
  ]
  return `${lines.map(foldVcardLine).join('\r\n')}\r\n`
}

const jpeg = await sharp(masterPath)
  .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
  .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
  .toBuffer()

const body = vcardDocument(jpeg.toString('base64'))
await writeFile(outPath, body, 'utf8')
console.info(`Wrote ${outPath} (${Buffer.byteLength(body)} bytes, photo ${jpeg.length} bytes)`)
