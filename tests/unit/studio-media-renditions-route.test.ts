import { beforeEach, describe, expect, it, vi } from 'vitest'

const requireStaffPayload = vi.fn()
const backfillMediaRenditions = vi.fn()
const countMediaMissingRenditions = vi.fn()
const revalidateStudioPaths = vi.fn()

vi.mock('@/lib/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/http')>()
  return {
    ...actual,
    requireStaffPayload,
  }
})

vi.mock('@/lib/media-rendition-backfill', () => ({
  backfillMediaRenditions,
  countMediaMissingRenditions,
}))

vi.mock('@/lib/revalidate', () => ({
  revalidateStudioPaths,
}))

const { GET, POST } = await import('../../src/app/(frontend)/api/studio/media/renditions/route')
const { jsonError } = await import('../../src/lib/http')

describe('studio media rendition backfill route', () => {
  beforeEach(() => {
    requireStaffPayload.mockReset()
    backfillMediaRenditions.mockReset()
    countMediaMissingRenditions.mockReset()
    revalidateStudioPaths.mockReset()
  })

  it('requires staff auth before reporting or running the backfill', async () => {
    requireStaffPayload.mockResolvedValue({
      user: null,
      payload: null,
      error: jsonError('Studio access required.', 401),
    })

    const remaining = await GET()
    expect(remaining.status).toBe(401)
    expect(await remaining.json()).toEqual({ error: 'Studio access required.' })

    const denied = await POST(
      new Request('http://localhost/api/studio/media/renditions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 1 }),
      }),
    )
    expect(denied.status).toBe(401)
    expect(backfillMediaRenditions).not.toHaveBeenCalled()
  })

  it('runs a staff batch and returns rendition counts', async () => {
    requireStaffPayload.mockResolvedValue({
      user: { id: 1, role: 'admin' },
      payload: { id: 'payload' },
      error: null,
    })
    backfillMediaRenditions.mockResolvedValue({
      scanned: 1,
      generated: 1,
      keptOriginal: 0,
      skipped: 4,
      failed: 0,
      remaining: 4,
    })

    const response = await POST(
      new Request('http://localhost/api/studio/media/renditions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 1 }),
      }),
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      scanned: 1,
      generated: 1,
      keptOriginal: 0,
      skipped: 4,
      failed: 0,
      remaining: 4,
    })
    expect(backfillMediaRenditions).toHaveBeenCalledWith({ id: 'payload' }, { limit: 1 })
    expect(revalidateStudioPaths).toHaveBeenCalled()
  })
})
