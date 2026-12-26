import 'dotenv/config'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getPayload, type Where } from 'payload'
import sharp from 'sharp'
import config from '../src/payload.config'
import { generateAndStoreDetailStrip, stillPhotoMedia } from '../src/lib/nail-strip-generate'
import { generateNailStripFromImages } from '../src/lib/nail-strip-server'
import { isVideoMedia } from '../src/lib/media'
import type { Media, NailSet } from '../src/payload-types'
import { readFile } from 'node:fs/promises'

type Args = {
  missingOnly: boolean
  setId: number | null
  dryRun: boolean
  apply: boolean
  outDir: string | null
}

function parseArgs(argv: string[]): Args {
  const args: Args = {
    missingOnly: false,
    setId: null,
    dryRun: false,
    apply: false,
    outDir: null,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--missing-only') args.missingOnly = true
    else if (token === '--dry-run') args.dryRun = true
    else if (token === '--apply') args.apply = true
    else if (token === '--set-id') {
      args.setId = Number(argv[i + 1])
      i += 1
    } else if (token === '--out-dir') {
      args.outDir = argv[i + 1] || null
      i += 1
    }
  }
  return args
}

function appOrigin(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '')
}

async function readMediaBytes(media: Media): Promise<Buffer | null> {
  const filename = isVideoMedia(media)
    ? media.sizes?.card?.filename || media.sizes?.thumb?.filename || media.filename
    : media.filename
  const url = isVideoMedia(media)
    ? media.sizes?.card?.url || media.thumbnailURL || media.sizes?.thumb?.url || media.url
    : media.url
  if (filename) {
    try {
      return await readFile(path.join(process.cwd(), 'media', filename))
    } catch {
      // Fall through to remote fetch.
    }
  }
  if (!url) return null
  const absolute = url.startsWith('http') ? url : `${appOrigin()}${url.startsWith('/') ? url : `/${url}`}`
  try {
    const response = await fetch(absolute)
    if (!response.ok) return null
    return Buffer.from(await response.arrayBuffer())
  } catch {
    return null
  }
}

async function contactSheet(before: Buffer | null, after: Buffer, label: string): Promise<Buffer> {
  const tileW = 640
  const tileH = 180
  const beforeTile = before
    ? await sharp(before).resize(tileW, tileH, { fit: 'contain', background: '#0B0A0C' }).png().toBuffer()
    : await sharp({
        create: { width: tileW, height: tileH, channels: 3, background: '#0B0A0C' },
      })
        .png()
        .toBuffer()
  const afterTile = await sharp(after).resize(tileW, tileH, { fit: 'contain', background: '#0B0A0C' }).png().toBuffer()
  const caption = Buffer.from(
    `<svg width="${tileW * 2 + 24}" height="36" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#0B0A0C"/><text x="12" y="24" fill="#F4B2A1" font-size="16">${label}</text></svg>`,
  )
  return sharp({
    create: {
      width: tileW * 2 + 24,
      height: tileH + 48,
      channels: 3,
      background: '#0B0A0C',
    },
  })
    .composite([
      { input: caption, left: 0, top: 6 },
      { input: beforeTile, left: 8, top: 40 },
      { input: afterTile, left: tileW + 16, top: 40 },
    ])
    .png()
    .toBuffer()
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const mutate = args.apply && !args.dryRun
  const payload = await getPayload({ config })
  let where: Where | undefined
  if (args.setId) where = { id: { equals: args.setId } }
  else if (args.missingOnly) where = { detailStripImage: { exists: false } }

  const result = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    depth: 1,
    limit: 500,
    pagination: false,
    where,
  })

  if (args.outDir) await mkdir(args.outDir, { recursive: true })

  let generated = 0
  let skipped = 0
  let failed = 0

  for (const doc of result.docs as NailSet[]) {
    if (args.missingOnly && doc.detailStripImage) {
      skipped += 1
      continue
    }
    if (doc.detailStripManual && !args.setId) {
      skipped += 1
      console.log(`Skip set ${doc.id}: manual strip`)
      continue
    }

    const photos = stillPhotoMedia(doc)
    const buffers: Buffer[] = []
    for (const media of photos) {
      const bytes = await readMediaBytes(media)
      if (bytes) buffers.push(bytes)
    }
    if (!buffers.length) {
      skipped += 1
      console.log(`Skip set ${doc.id}: no still photos`)
      continue
    }

    try {
      if (mutate) {
        const stored = await generateAndStoreDetailStrip(payload, doc.id, { force: Boolean(args.setId) })
        if (stored.status !== 'ready') {
          failed += 1
          console.log(`Failed set ${doc.id}: ${stored.message || stored.status}`)
          continue
        }
        generated += 1
        console.log(`Updated set ${doc.id}`)
        continue
      }

      const strip = await generateNailStripFromImages(buffers)
      generated += 1
      console.log(`Generated set ${doc.id} (${strip.nails.length} nails)`)
      if (args.outDir) {
        const afterPath = path.join(args.outDir, `set-${doc.id}-after.png`)
        await writeFile(afterPath, strip.png)
        let before: Buffer | null = null
        if (doc.detailStripImage && typeof doc.detailStripImage === 'object') {
          before = await readMediaBytes(doc.detailStripImage as Media)
          if (before) await writeFile(path.join(args.outDir, `set-${doc.id}-before.png`), before)
        }
        const sheet = await contactSheet(before, strip.png, `Set ${doc.id} before / after`)
        await writeFile(path.join(args.outDir, `set-${doc.id}-review.png`), sheet)
      }
    } catch (error) {
      failed += 1
      console.log(`Failed set ${doc.id}: ${error instanceof Error ? error.message : 'unknown error'}`)
    }
  }

  console.log(
    `${mutate ? 'Applied' : 'Previewed'} ${generated} strips. Skipped ${skipped}. Failed ${failed}.${
      mutate ? '' : ' Pass --apply to write DB and Blob.'
    }`,
  )
  process.exit(failed && !generated ? 1 : 0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
