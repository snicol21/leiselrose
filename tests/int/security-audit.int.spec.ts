import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import config from '../../src/payload.config'
import { getPublicLookbook } from '../../src/lib/queries'

const hasDb = Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET)

describe.skipIf(!hasDb)('security audit regressions', () => {
  let payload: Payload

  beforeAll(async () => {
    payload = await getPayload({ config })
  })

  afterAll(async () => {
    await payload.db.destroy?.()
  })

  it('hides private client photos from unauthenticated media reads', async () => {
    const stamp = Date.now()
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Private Media Client',
        email: `private-media-${stamp}@example.com`,
        password: `private-media-password-${stamp}`,
        role: 'client',
        phone: `+1555${String(stamp).slice(-7)}`,
        accountEnabled: true,
      },
    })
    const png = await sharp({
      create: { width: 24, height: 24, channels: 3, background: '#224466' },
    })
      .png()
      .toBuffer()
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: 'Private client nail photo' },
      file: {
        data: png,
        mimetype: 'image/png',
        name: `private-media-${stamp}.png`,
        size: png.length,
      },
    })
    const set = await payload.create({
      collection: 'nail-sets',
      overrideAccess: true,
      data: {
        title: 'Private Media Set',
        client: client.id,
        photos: [media.id],
        completedAt: new Date().toISOString(),
        priceCents: 4100,
        featuredInLookbook: false,
      },
    })

    try {
      await expect(
        payload.find({
          collection: 'media',
          overrideAccess: false,
        }),
      ).rejects.toThrow()
      await expect(
        payload.findByID({
          collection: 'media',
          id: media.id,
          overrideAccess: false,
        }),
      ).rejects.toThrow()

      const lookbook = await getPublicLookbook()
      expect(lookbook.some((item) => item.id === String(set.id))).toBe(false)
      expect(lookbook.every((item) => item.photos.length > 0)).toBe(true)
    } finally {
      await payload.delete({ collection: 'nail-sets', id: set.id, overrideAccess: true })
      await payload.delete({ collection: 'media', id: media.id, overrideAccess: true })
      await payload.delete({ collection: 'users', id: client.id, overrideAccess: true })
    }
  })

  it('rejects password login for a disabled client', async () => {
    const stamp = Date.now()
    const password = `disabled-login-${stamp}`
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Disabled Login Client',
        email: `disabled-login-${stamp}@example.com`,
        password,
        role: 'client',
        phone: `+1556${String(stamp).slice(-7)}`,
        accountEnabled: true,
      },
    })

    try {
      const enabled = await payload.login({
        collection: 'users',
        data: { email: client.email, password },
      })
      expect(enabled.token).toBeTruthy()

      await payload.update({
        collection: 'users',
        id: client.id,
        overrideAccess: true,
        data: { accountEnabled: false },
      })

      await expect(
        payload.login({
          collection: 'users',
          data: { email: client.email, password },
        }),
      ).rejects.toThrow()
    } finally {
      await payload.delete({ collection: 'users', id: client.id, overrideAccess: true })
    }
  })

  it('rejects SVG uploads that could be served as active content', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
    )
    await expect(
      payload.create({
        collection: 'media',
        overrideAccess: true,
        data: { alt: 'SVG probe' },
        file: {
          data: svg,
          mimetype: 'image/svg+xml',
          name: `xss-${Date.now()}.svg`,
          size: svg.length,
        },
      }),
    ).rejects.toThrow()
  })
})
