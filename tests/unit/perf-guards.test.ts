import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

describe('performance regression guards', () => {
  it('keeps public lookbook and set detail queries on the shared public helpers', () => {
    expect(read('src/app/(frontend)/lookbook/(index)/page.tsx')).toContain('getPublicLookbook()')
    expect(read('src/app/(frontend)/lookbook/(index)/page.tsx')).toContain('lookbookLcpImage')
    expect(read('src/components/LookbookBrowser.tsx')).toContain('lcpPoster={index === 0}')
    expect(read('src/app/(frontend)/lookbook/(index)/page.tsx')).not.toContain('useSearchParams')
    expect(read('src/components/LookbookBrowser.tsx')).not.toContain('useSearchParams')
    expect(read('src/app/(frontend)/lookbook/[id]/page.tsx')).toContain('getPublicLookbookSet(id)')
    expect(read('src/lib/queries.ts')).toContain("collection: 'nail-sets'")
    expect(read('src/lib/queries.ts')).toContain('featuredInLookbook: { equals: true }')
  })

  it('keeps private studio and auth responses on no-store cache headers', () => {
    const headers = read('src/lib/pwa-cache-headers.ts')
    expect(headers).toContain("source: '/studio'")
    expect(headers).toContain("source: '/my-nails'")
    expect(headers).toContain('PWA_PRIVATE_CACHE_CONTROL')
    expect(read('src/lib/pwa-request-policy.ts')).toContain(
      "export const PWA_PRIVATE_CACHE_CONTROL = 'private, no-store, max-age=0, must-revalidate'",
    )
  })

  it('keeps the media route on the Range-aware file server', () => {
    expect(read('src/app/(frontend)/api/media/file/[filename]/route.ts')).toContain('serveMediaFile')
    expect(read('src/lib/media-range.ts')).toContain("public, max-age=31536000")
  })

  it('keeps lookbook cards paging in the browser so scroll restore can reuse the same list', () => {
    expect(read('src/components/LookbookBrowser.tsx')).toContain('lookbookVisibleSlice(visible, visibleCount)')
    expect(read('src/lib/lookbook-page.ts')).toContain('export const LOOKBOOK_PAGE_SIZE = 24')
  })
})
