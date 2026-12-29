import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const getPayloadClient = vi.fn()
const selfHealMediaDerivatives = vi.fn()
const revalidateStudioPaths = vi.fn()

vi.mock('@/lib/payload', () => ({
  getPayloadClient,
}))

vi.mock('@/lib/media-self-heal', () => ({
  selfHealMediaDerivatives,
}))

vi.mock('@/lib/revalidate', () => ({
  revalidateStudioPaths,
}))

const { GET, POST } = await import('../../src/app/(frontend)/api/cron/media-derivatives/route')

describe('media derivative cron self-heal', () => {
  beforeEach(() => {
    process.env.CRON_SECRET = 'cron-secret-for-tests'
    getPayloadClient.mockReset()
    selfHealMediaDerivatives.mockReset()
    revalidateStudioPaths.mockReset()
  })

  afterEach(() => {
    delete process.env.CRON_SECRET
  })

  it('rejects cron calls without the shared secret', async () => {
    const denied = await GET(new Request('http://localhost/api/cron/media-derivatives'))
    expect(denied.status).toBe(401)
    expect(selfHealMediaDerivatives).not.toHaveBeenCalled()
  })

  it('self-heals missing derivatives and logs through the shared batch helper', async () => {
    const payload = { id: 'payload' }
    getPayloadClient.mockResolvedValue(payload)
    selfHealMediaDerivatives.mockResolvedValue({
      placeholders: {
        scanned: 2,
        placeholdersGenerated: 2,
        postersGenerated: 1,
        skipped: 0,
        failed: 0,
        remaining: 0,
      },
      renditions: {
        scanned: 1,
        generated: 1,
        keptOriginal: 0,
        skipped: 0,
        failed: 0,
        remaining: 0,
      },
      fixed: 4,
      remaining: 0,
    })

    const response = await GET(
      new Request('http://localhost/api/cron/media-derivatives', {
        headers: { authorization: 'Bearer cron-secret-for-tests' },
      }),
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ fixed: 4, remaining: 0 })
    expect(selfHealMediaDerivatives).toHaveBeenCalledWith(payload)
    expect(revalidateStudioPaths).toHaveBeenCalled()

    const posted = await POST(
      new Request('http://localhost/api/cron/media-derivatives', {
        method: 'POST',
        headers: { authorization: 'Bearer cron-secret-for-tests' },
      }),
    )
    expect(posted.status).toBe(200)
  })

  it('schedules the same self-heal path as a nightly Vercel cron', () => {
    const vercel = readFileSync(path.resolve(__dirname, '../../vercel.json'), 'utf8')
    expect(vercel).toContain('/api/cron/media-derivatives')
    expect(vercel).toContain('0 8 * * *')
  })
})
