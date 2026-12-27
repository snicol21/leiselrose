import 'dotenv/config'
import { chromium } from '@playwright/test'
import { getPayload } from 'payload'
import sharp from 'sharp'
import config from '../src/payload.config'
import { isVideoMedia, videoPosterUrl } from '../src/lib/media'
import { attachPosterToVideoMedia } from '../src/lib/studio-media-upload'
import type { Media } from '../src/payload-types'

function posterFilenameFor(video: Media): string {
  const base = String(video.filename || `clip-${video.id}`).replace(/\.[^.]+$/, '')
  return `${base}-poster.jpg`
}

async function findExistingPoster(payload: Awaited<ReturnType<typeof getPayload>>, video: Media): Promise<Media | null> {
  const filename = posterFilenameFor(video)
  const result = await payload.find({
    collection: 'media',
    overrideAccess: true,
    limit: 1,
    where: { filename: { equals: filename } },
  })
  return (result.docs[0] as Media | undefined) || null
}

async function capturePosterJpeg(videoUrl: string): Promise<Buffer | null> {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await page.setContent(
      `<!doctype html><video id="clip" muted playsinline preload="auto" src="${videoUrl}"></video>`,
      { waitUntil: 'domcontentloaded' },
    )
    const dataUrl = await page.evaluate(async () => {
      const video = document.getElementById('clip') as HTMLVideoElement | null
      if (!video) return null
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error('video load timeout')), 15000)
        video.addEventListener(
          'loadeddata',
          () => {
            window.clearTimeout(timer)
            resolve()
          },
          { once: true },
        )
        video.addEventListener(
          'error',
          () => {
            window.clearTimeout(timer)
            reject(new Error('video load failed'))
          },
          { once: true },
        )
      })
      const seekTo = Math.min(0.001, Math.max((video.duration || 0) - 0.001, 0))
      if (seekTo > 0) {
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(() => resolve(), 2000)
          video.addEventListener(
            'seeked',
            () => {
              window.clearTimeout(timer)
              resolve()
            },
            { once: true },
          )
          video.currentTime = seekTo
        })
      }
      if (!video.videoWidth || !video.videoHeight) return null
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const context = canvas.getContext('2d')
      if (!context) return null
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/jpeg', 0.86)
    })
    if (!dataUrl?.startsWith('data:image/jpeg;base64,')) return null
    return Buffer.from(dataUrl.slice('data:image/jpeg;base64,'.length), 'base64')
  } catch {
    return null
  } finally {
    await browser.close()
  }
}

async function createPosterMedia(
  payload: Awaited<ReturnType<typeof getPayload>>,
  video: Media,
  jpeg: Buffer,
): Promise<Media> {
  const normalized = await sharp(jpeg).jpeg({ quality: 86 }).toBuffer()
  return (await payload.create({
    collection: 'media',
    overrideAccess: true,
    data: { alt: video.alt || 'Finished nail set by Leisel Rose' },
    file: {
      data: normalized,
      mimetype: 'image/jpeg',
      name: posterFilenameFor(video),
      size: normalized.length,
    },
  })) as Media
}

async function main() {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'media',
    overrideAccess: true,
    limit: 1000,
    pagination: false,
  })

  let linked = 0
  let generated = 0
  let skipped = 0

  for (const doc of result.docs as Media[]) {
    if (!isVideoMedia(doc) || videoPosterUrl(doc)) {
      skipped += 1
      continue
    }

    let poster = await findExistingPoster(payload, doc)
    if (!poster) {
      const sourceUrl = doc.url || (doc.filename ? `/api/media/file/${doc.filename}` : '')
      const absolute =
        sourceUrl.startsWith('http') || !process.env.NEXT_PUBLIC_APP_URL
          ? sourceUrl
          : `${process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}${sourceUrl}`
      const jpeg = absolute ? await capturePosterJpeg(absolute) : null
      if (!jpeg) {
        skipped += 1
        payload.logger.warn(`Could not build a poster for video media ${doc.id}`)
        continue
      }
      poster = await createPosterMedia(payload, doc, jpeg)
      generated += 1
    }

    await attachPosterToVideoMedia(payload, doc, poster)
    linked += 1
  }

  payload.logger.info(`Video poster backfill linked ${linked}, generated ${generated}, skipped ${skipped}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
