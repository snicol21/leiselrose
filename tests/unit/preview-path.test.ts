import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { isPreviewImagePath } from '../../src/lib/preview-path'

const state = vi.hoisted(() => ({ headers: new Headers() }))

vi.mock('next/headers', () => ({
  headers: async () => state.headers,
}))

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`)
  },
}))

vi.mock('../../src/lib/auth', () => ({
  getCurrentUser: async () => null,
}))

const { proxy } = await import('../../src/proxy')
const { isPreviewImageRequest } = await import('../../src/lib/preview-request')

describe('preview image paths', () => {
  it.each([
    '/studio/opengraph-image',
    '/studio/opengraph-image-yavur0',
    '/studio/twitter-image',
    '/studio/twitter-image-yavur0',
    '/receipt/abc/opengraph-image-1diuhs',
  ])('matches the final image segment in %s', (pathname) => {
    expect(isPreviewImagePath(pathname)).toBe(true)
  })

  it.each([
    '/studio/opengraph-image/x',
    '/studio/clients/1',
    '/studio/opengraph-imagex/clients',
    '/my-nails/opengraph-image/foo',
    '/studio/opengraph-image/',
    '/studio/opengraph-image-',
    '/studio/opengraph-image-abc.png',
    '/studio/twitter-image-yavur0/clients',
  ])('does not match %s', (pathname) => {
    expect(isPreviewImagePath(pathname)).toBe(false)
  })
})

describe('studio authentication', () => {
  beforeEach(() => {
    state.headers = new Headers()
  })

  it('lets logged-out visitors load the studio preview images', async () => {
    for (const pathname of ['/studio/opengraph-image', '/studio/opengraph-image-yavur0', '/studio/twitter-image-yavur0']) {
      const response = await proxy(new NextRequest(`https://leiselrose.com${pathname}`))
      expect(response.headers.get('location')).toBeNull()
    }
  })

  it.each([
    '/studio',
    '/studio/clients',
    '/studio/clients/1',
    '/studio/opengraph-image/x',
    '/studio/opengraph-imagex/clients',
    '/my-nails/opengraph-image/foo',
  ])('redirects logged-out visitors from %s to login', async (pathname) => {
    const response = await proxy(new NextRequest(`https://leiselrose.com${pathname}`))
    const location = response.headers.get('location')
    expect(location).not.toBeNull()
    if (!location) throw new Error('Expected a login redirect')
    const url = new URL(location)
    expect(url.pathname).toBe('/login')
    expect(url.searchParams.get('next')).toBe(pathname)
  })

  it('only treats the pathname recorded by the proxy as a preview request', async () => {
    state.headers = new Headers({
      'x-leisel-pathname': '/studio/clients',
      'next-url': '/studio/opengraph-image',
      'x-url': '/studio/opengraph-image',
      'x-invoke-path': '/studio/opengraph-image',
      'x-matched-path': '/studio/opengraph-image',
      'x-forwarded-uri': '/studio/opengraph-image',
    })
    expect(await isPreviewImageRequest()).toBe(false)

    const { default: StudioLayout } = await import('../../src/app/(frontend)/studio/layout')
    await expect(StudioLayout({ children: null })).rejects.toThrow('redirect:/login?next=/studio')

    state.headers = new Headers({ 'x-leisel-pathname': '/studio/opengraph-image-yavur0' })
    expect(await isPreviewImageRequest()).toBe(true)
    await expect(StudioLayout({ children: 'image' })).resolves.toBe('image')
  })
})
