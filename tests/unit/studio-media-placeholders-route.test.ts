import { beforeEach, describe, expect, it, vi } from 'vitest'

const requireStaffPayload = vi.fn()
const backfillMediaPlaceholders = vi.fn()
const countMediaMissingPlaceholders = vi.fn()

vi.mock('@/lib/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/http')>()
  return {
    ...actual,
    requireStaffPayload,
  }
})

vi.mock('@/lib/media-placeholder-backfill', () => ({
  backfillMediaPlaceholders,
  countMediaMissingPlaceholders,
}))

const { GET, POST } = await import('../../src/app/(frontend)/api/studio/media/placeholders/route')
const { jsonError } = await import('../../src/lib/http')

describe('studio media placeholder backfill route', () => {
  beforeEach(() => {
    requireStaffPayload.mockReset()
    backfillMediaPlaceholders.mockReset()
    countMediaMissingPlaceholders.mockReset()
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
      new Request('http://localhost/api/studio/media/placeholders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 4 }),
      }),
    )
    expect(denied.status).toBe(401)
    expect(backfillMediaPlaceholders).not.toHaveBeenCalled()
  })

  it('runs a staff batch and returns placeholder counts', async () => {
    requireStaffPayload.mockResolvedValue({
      user: { id: 1, role: 'admin' },
      payload: { id: 'payload' },
      error: null,
    })
    backfillMediaPlaceholders.mockResolvedValue({
      scanned: 4,
      placeholdersGenerated: 3,
      postersGenerated: 1,
      skipped: 0,
      failed: 0,
      remaining: 12,
    })

    const response = await POST(
      new Request('http://localhost/api/studio/media/placeholders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 4 }),
      }),
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      scanned: 4,
      placeholdersGenerated: 3,
      postersGenerated: 1,
      skipped: 0,
      failed: 0,
      remaining: 12,
    })
    expect(backfillMediaPlaceholders).toHaveBeenCalledWith({ id: 'payload' }, { limit: 4 })
  })
})
