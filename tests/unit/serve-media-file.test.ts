import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { serveMediaFile } from '../../src/lib/serve-media-file'

const MEDIA_DIR = path.resolve(process.cwd(), 'media')
const FILENAME = 'range-probe-clip.mp4'
const BYTES = Buffer.from('abcdefghijklmnopqrstuvwxyz')

describe('serveMediaFile Range responses', () => {
  beforeAll(() => {
    mkdirSync(MEDIA_DIR, { recursive: true })
    writeFileSync(path.join(MEDIA_DIR, FILENAME), BYTES)
  })

  afterAll(() => {
    rmSync(path.join(MEDIA_DIR, FILENAME), { force: true })
  })

  it('returns 206 Partial Content for the WebKit bytes=0-1 probe', async () => {
    const response = await serveMediaFile(
      new Request(`http://localhost/api/media/file/${FILENAME}`, {
        headers: { Range: 'bytes=0-1' },
      }),
      FILENAME,
    )
    expect(response.status).toBe(206)
    expect(response.headers.get('Accept-Ranges')).toBe('bytes')
    expect(response.headers.get('Content-Range')).toBe(`bytes 0-1/${BYTES.length}`)
    expect(response.headers.get('Content-Length')).toBe('2')
    expect(response.headers.get('Content-Type')).toBe('video/mp4')
    expect(response.headers.get('Vary')).toBe('Range')
    expect(Buffer.from(await response.arrayBuffer()).toString()).toBe('ab')
  })

  it('returns 200 with the full body when Range is omitted', async () => {
    const response = await serveMediaFile(new Request(`http://localhost/api/media/file/${FILENAME}`), FILENAME)
    expect(response.status).toBe(200)
    expect(response.headers.get('Accept-Ranges')).toBe('bytes')
    expect(response.headers.get('Content-Length')).toBe(String(BYTES.length))
    expect(Buffer.from(await response.arrayBuffer()).equals(BYTES)).toBe(true)
  })

  it('returns 416 for an unsatisfiable Range and supports HEAD', async () => {
    const invalid = await serveMediaFile(
      new Request(`http://localhost/api/media/file/${FILENAME}`, {
        headers: { Range: 'bytes=999-1000' },
      }),
      FILENAME,
    )
    expect(invalid.status).toBe(416)
    expect(invalid.headers.get('Content-Range')).toBe(`bytes */${BYTES.length}`)

    const head = await serveMediaFile(
      new Request(`http://localhost/api/media/file/${FILENAME}`, { method: 'HEAD' }),
      FILENAME,
    )
    expect(head.status).toBe(200)
    expect(head.headers.get('Accept-Ranges')).toBe('bytes')
    expect(head.headers.get('Content-Length')).toBe(String(BYTES.length))
    expect(await head.arrayBuffer()).toEqual(new ArrayBuffer(0))
  })
})
