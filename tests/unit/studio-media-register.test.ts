import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@vercel/blob', () => ({
  del: vi.fn(async () => undefined),
}))

const { createStudioMediaFromDirectUpload } = await import('../../src/lib/studio-media-upload')

const TOKEN = 'vercel_blob_rw_abc123_secret'
const BASE = 'https://abc123.public.blob.vercel-storage.com'

afterEach(() => {
  delete process.env.BLOB_READ_WRITE_TOKEN
  vi.unstubAllGlobals()
})

describe('studio media registration from direct uploads', () => {
  it('downloads a trusted blob and creates Payload media with the original filename', async () => {
    process.env.BLOB_READ_WRITE_TOKEN = TOKEN
    const bytes = Buffer.from('fake-jpeg-bytes')
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        expect(url).toBe(`${BASE}/studio/IMG_1001.jpg`)
        return new Response(bytes, { status: 200, headers: { 'Content-Type': 'image/jpeg' } })
      }),
    )

    const created: Array<{ name: string; mimetype: string; alt: string }> = []
    const payload = {
      create: vi.fn(async ({ data, file }: { data: { alt: string }; file: { name: string; mimetype: string } }) => {
        created.push({ name: file.name, mimetype: file.mimetype, alt: data.alt })
        return {
          id: 44,
          alt: data.alt,
          filename: file.name,
          mimeType: file.mimetype,
        }
      }),
      update: vi.fn(),
    }

    const media = await createStudioMediaFromDirectUpload(
      payload as never,
      {
        url: `${BASE}/studio/IMG_1001.jpg`,
        pathname: 'studio/IMG_1001.jpg',
        filename: 'IMG_1001.jpg',
        mimeType: 'image/jpeg',
        size: bytes.length,
      },
      'Soft pink set nail set by Leisel Rose',
    )

    expect(media.id).toBe(44)
    expect(created).toEqual([
      {
        name: 'IMG_1001.jpg',
        mimetype: 'image/jpeg',
        alt: 'Soft pink set nail set by Leisel Rose',
      },
    ])
  })

  it('refuses to register a blob from an untrusted host', async () => {
    process.env.BLOB_READ_WRITE_TOKEN = TOKEN
    await expect(
      createStudioMediaFromDirectUpload(
        { create: vi.fn(), update: vi.fn() } as never,
        {
          url: 'https://evil.example/studio/IMG_1001.jpg',
          pathname: 'studio/IMG_1001.jpg',
          filename: 'IMG_1001.jpg',
          mimeType: 'image/jpeg',
          size: 12,
        },
        'Set',
      ),
    ).rejects.toThrow('That upload could not be verified.')
  })
})
