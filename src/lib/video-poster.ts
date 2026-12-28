import { isVideoFile } from './media'

const POSTER_MIME = 'image/jpeg'
const POSTER_QUALITY = 0.86
const POSTER_SEEK_SECONDS = 0.001

function posterFilename(name: string | null | undefined): string {
  const base = String(name || 'clip')
    .replace(/\.[^.]+$/, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${base || 'clip'}-poster.jpg`
}

export async function captureVideoPosterFile(file: File): Promise<File | null> {
  if (typeof document === 'undefined' || !isVideoFile(file)) return null

  const objectUrl = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = objectUrl

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('poster timeout')), 8000)
      const finish = (error?: Error) => {
        window.clearTimeout(timer)
        if (error) reject(error)
        else resolve()
      }
      video.addEventListener('loadeddata', () => finish(), { once: true })
      video.addEventListener('error', () => finish(new Error('poster load failed')), { once: true })
    })

    if (video.readyState < 2) return null
    const seekTo = Math.min(POSTER_SEEK_SECONDS, Math.max((video.duration || 0) - 0.001, 0))
    if (Number.isFinite(seekTo) && seekTo > 0) {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => resolve(), 1500)
        video.addEventListener(
          'seeked',
          () => {
            window.clearTimeout(timer)
            resolve()
          },
          { once: true },
        )
        try {
          video.currentTime = seekTo
        } catch {
          window.clearTimeout(timer)
          resolve()
        }
      })
    }

    const width = video.videoWidth
    const height = video.videoHeight
    if (!width || !height) return null

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return null
    context.drawImage(video, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, POSTER_MIME, POSTER_QUALITY)
    })
    if (!blob) return null
    return new File([blob], posterFilename(file.name), { type: POSTER_MIME })
  } catch {
    return null
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(objectUrl)
  }
}

export async function appendStudioMediaUploads(form: FormData, files: File[]): Promise<void> {
  for (const file of files) {
    if (!(file instanceof File)) continue
    form.append('photos', file)
    if (!isVideoFile(file)) {
      form.append('posters', new File([], 'skip', { type: 'application/octet-stream' }))
      continue
    }
    const poster = await captureVideoPosterFile(file)
    form.append('posters', poster || new File([], 'skip', { type: 'application/octet-stream' }))
  }
}
