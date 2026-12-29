import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { sanitizeMediaFilename, vercelBlobObjectUrl, vercelBlobPublicBaseUrl } from './media-filename'

const LOCAL_MEDIA_DIR = path.resolve(process.cwd(), 'media')

export type ReadableMedia = {
  url?: string | null
  filename?: string | null
}

function localFilePath(filename: string): string | null {
  const resolved = path.resolve(LOCAL_MEDIA_DIR, filename)
  if (!resolved.startsWith(LOCAL_MEDIA_DIR + path.sep)) return null
  return resolved
}

async function readLocal(filename: string): Promise<Buffer | null> {
  const filePath = localFilePath(filename)
  if (!filePath) return null
  try {
    const bytes = await readFile(filePath)
    return bytes.byteLength ? bytes : null
  } catch {
    return null
  }
}

async function readUrl(url: string): Promise<Buffer | null> {
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const bytes = Buffer.from(await response.arrayBuffer())
    return bytes.byteLength ? bytes : null
  } catch {
    return null
  }
}

function filenameFromMedia(media: ReadableMedia): string | null {
  const fromName = sanitizeMediaFilename(media.filename)
  if (fromName) return fromName
  const url = String(media.url || '').trim()
  const marker = '/api/media/file/'
  const index = url.indexOf(marker)
  if (index < 0) return null
  return sanitizeMediaFilename(url.slice(index + marker.length).split('?')[0] || '')
}

function absoluteMediaUrl(url: string): string | null {
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  if (!url.startsWith('/')) return null
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || ''
  return base ? `${base}${url}` : null
}

export async function readMediaBytes(media: ReadableMedia): Promise<Buffer | null> {
  const filename = filenameFromMedia(media)
  if (filename) {
    const local = await readLocal(filename)
    if (local) return local
  }

  const url = String(media.url || '').trim()
  const absolute = absoluteMediaUrl(url)
  if (absolute) {
    const remote = await readUrl(absolute)
    if (remote) return remote
  }

  if (filename) {
    const baseUrl = vercelBlobPublicBaseUrl(process.env.BLOB_READ_WRITE_TOKEN)
    if (baseUrl) {
      const blob = await readUrl(vercelBlobObjectUrl(baseUrl, filename))
      if (blob) return blob
    }
  }

  return null
}
