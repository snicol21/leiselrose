import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import {
  mediaContentTypeFromFilename,
  sanitizeMediaFilename,
  vercelBlobObjectUrl,
  vercelBlobPublicBaseUrl,
} from './media-filename'
import {
  mediaFileHeaders,
  parseByteRange,
  partialContentLength,
  unsatisfiedRangeHeader,
} from './media-range'

const LOCAL_MEDIA_DIR = path.resolve(process.cwd(), 'media')

type MediaFileSource = {
  filename: string
  size: number
  contentType: string
  read: (range?: { start: number; end: number } | null) => Promise<Buffer | null>
}

function localFilePath(filename: string): string | null {
  const resolved = path.resolve(LOCAL_MEDIA_DIR, filename)
  if (!resolved.startsWith(LOCAL_MEDIA_DIR + path.sep)) return null
  return resolved
}

async function localMediaSource(filename: string): Promise<MediaFileSource | null> {
  const filePath = localFilePath(filename)
  if (!filePath) return null
  try {
    const info = await stat(filePath)
    if (!info.isFile()) return null
    return {
      filename,
      size: info.size,
      contentType: mediaContentTypeFromFilename(filename),
      read: async (range) => {
        const stream = createReadStream(filePath, range ? { start: range.start, end: range.end } : undefined)
        const chunks: Buffer[] = []
        for await (const chunk of stream) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
        }
        return Buffer.concat(chunks)
      },
    }
  } catch {
    return null
  }
}

async function blobMediaSource(filename: string): Promise<MediaFileSource | null> {
  const baseUrl = vercelBlobPublicBaseUrl(process.env.BLOB_READ_WRITE_TOKEN)
  if (!baseUrl) return null
  const objectUrl = vercelBlobObjectUrl(baseUrl, filename)
  const head = await fetch(objectUrl, { method: 'HEAD' })
  if (!head.ok) return null
  const size = Number(head.headers.get('content-length') || '')
  if (!Number.isFinite(size) || size < 0) return null
  const contentType = head.headers.get('content-type') || mediaContentTypeFromFilename(filename)
  return {
    filename,
    size,
    contentType,
    read: async (range) => {
      const headers = new Headers()
      if (range) headers.set('Range', `bytes=${range.start}-${range.end}`)
      const response = await fetch(objectUrl, { headers })
      if (!response.ok && response.status !== 206) return null
      return Buffer.from(await response.arrayBuffer())
    },
  }
}

async function resolveMediaSource(filename: string): Promise<MediaFileSource | null> {
  return (await localMediaSource(filename)) || (await blobMediaSource(filename))
}

function methodNotAllowed(): Response {
  return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
}

export async function serveMediaFile(request: Request, rawFilename: string): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return methodNotAllowed()

  const filename = sanitizeMediaFilename(rawFilename)
  if (!filename) {
    return Response.json({ errors: [{ message: 'Something went wrong.' }] }, { status: 400 })
  }

  const source = await resolveMediaSource(filename)
  if (!source) {
    return new Response(null, { status: 404, statusText: 'Not Found' })
  }

  const parsed = parseByteRange(request.headers.get('range'), source.size)
  if (parsed.type === 'invalid') {
    const headers = new Headers()
    headers.set('Accept-Ranges', 'bytes')
    headers.set('Content-Range', unsatisfiedRangeHeader(source.size))
    headers.set('Vary', 'Range')
    return new Response(null, { status: 416, headers })
  }

  const range = parsed.type === 'partial' ? parsed.range : null
  const contentLength = range ? partialContentLength(range) : source.size
  const headers = mediaFileHeaders({
    contentType: source.contentType,
    contentLength,
    fileSize: source.size,
    range,
    filename: source.filename,
  })
  const status = range ? 206 : 200

  if (request.method === 'HEAD') {
    return new Response(null, { status, headers })
  }

  const body = await source.read(range)
  if (!body) {
    return new Response(null, { status: 404, statusText: 'Not Found' })
  }
  return new Response(new Uint8Array(body), { status, headers })
}
