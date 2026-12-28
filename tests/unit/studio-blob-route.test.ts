import { beforeEach, describe, expect, it, vi } from 'vitest'

const requireStaffRequest = vi.fn()
const handleUpload = vi.fn()

vi.mock('@/lib/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/http')>()
  return {
    ...actual,
    requireStaffRequest,
  }
})

vi.mock('@vercel/blob/client', () => ({
  handleUpload,
}))

const { GET, POST } = await import('../../src/app/(frontend)/api/studio/media/blob/route')
const { jsonError } = await import('../../src/lib/http')

describe('studio blob token route', () => {
  beforeEach(() => {
    requireStaffRequest.mockReset()
    handleUpload.mockReset()
    delete process.env.BLOB_READ_WRITE_TOKEN
  })

  it('requires staff auth before reporting upload mode or issuing a token', async () => {
    requireStaffRequest.mockResolvedValue({ user: null, error: jsonError('Studio access required.', 401) })

    const mode = await GET()
    expect(mode.status).toBe(401)
    expect(await mode.json()).toEqual({ error: 'Studio access required.' })

    const denied = await POST(
      new Request('http://localhost/api/studio/media/blob', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'blob.generate-client-token', payload: {} }),
      }),
    )
    expect(denied.status).toBe(401)
    expect(handleUpload).not.toHaveBeenCalled()
  })

  it('reports local fallback when the blob token is unset', async () => {
    requireStaffRequest.mockResolvedValue({ user: { id: 1, role: 'admin' }, error: null })
    const mode = await GET()
    expect(mode.status).toBe(200)
    expect(await mode.json()).toEqual({ enabled: false })

    const upload = await POST(
      new Request('http://localhost/api/studio/media/blob', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'blob.generate-client-token', payload: {} }),
      }),
    )
    expect(upload.status).toBe(503)
  })

  it('rejects SVG and accepts a valid image or video before issuing a token', async () => {
    process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_abc123_secret'
    requireStaffRequest.mockResolvedValue({ user: { id: 1, role: 'admin' }, error: null })
    handleUpload.mockImplementation(async ({ onBeforeGenerateToken, body }) => {
      const constraints = await onBeforeGenerateToken(body.payload.pathname, body.payload.clientPayload, false)
      return { type: 'blob.generate-client-token', clientToken: 'client-token', constraints }
    })

    const svg = await POST(
      new Request('http://localhost/api/studio/media/blob', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'blob.generate-client-token',
          payload: {
            pathname: 'studio/xss.svg',
            clientPayload: JSON.stringify({ filename: 'xss.svg', mimeType: 'image/svg+xml', size: 1200 }),
          },
        }),
      }),
    )
    expect(svg.status).toBe(400)
    expect(await svg.json()).toEqual({ error: 'Choose a photo or a short MP4, MOV, or WebM clip.' })

    const photo = await POST(
      new Request('http://localhost/api/studio/media/blob', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'blob.generate-client-token',
          payload: {
            pathname: 'studio/IMG_1001.HEIC',
            clientPayload: JSON.stringify({ filename: 'IMG_1001.HEIC', mimeType: '', size: 2400000 }),
          },
        }),
      }),
    )
    expect(photo.status).toBe(200)
    const photoBody = (await photo.json()) as { constraints: { allowedContentTypes: string[] } }
    expect(photoBody.constraints.allowedContentTypes).toContain('image/heic')

    const clip = await POST(
      new Request('http://localhost/api/studio/media/blob', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'blob.generate-client-token',
          payload: {
            pathname: 'studio/IMG_1004.MOV',
            clientPayload: JSON.stringify({ filename: 'IMG_1004.MOV', mimeType: '', size: 8000000 }),
          },
        }),
      }),
    )
    expect(clip.status).toBe(200)
    const clipBody = (await clip.json()) as { constraints: { allowedContentTypes: string[] } }
    expect(clipBody.constraints.allowedContentTypes).toContain('video/quicktime')
  })
})
