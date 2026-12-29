import { describe, expect, it, vi } from 'vitest'

const backfillMediaPlaceholders = vi.fn()
const backfillMediaRenditions = vi.fn()

vi.mock('../../src/lib/media-placeholder-backfill', () => ({
  backfillMediaPlaceholders,
}))

vi.mock('../../src/lib/media-rendition-backfill', () => ({
  backfillMediaRenditions,
}))

const { selfHealMediaDerivatives } = await import('../../src/lib/media-self-heal')

describe('media derivative self-heal', () => {
  it('runs placeholder and rendition batches and logs the fixed count', async () => {
    backfillMediaPlaceholders.mockResolvedValue({
      scanned: 2,
      placeholdersGenerated: 1,
      postersGenerated: 1,
      skipped: 3,
      failed: 0,
      remaining: 1,
    })
    backfillMediaRenditions.mockResolvedValue({
      scanned: 1,
      generated: 1,
      keptOriginal: 0,
      skipped: 2,
      failed: 0,
      remaining: 2,
    })
    const logger = { info: vi.fn() }
    const counts = await selfHealMediaDerivatives({ logger } as never)
    expect(counts.fixed).toBe(3)
    expect(counts.remaining).toBe(3)
    expect(logger.info).toHaveBeenCalledWith(expect.stringContaining('Media self-heal fixed 3 items'))
    expect(backfillMediaPlaceholders).toHaveBeenCalledWith({ logger }, { limit: 8 })
    expect(backfillMediaRenditions).toHaveBeenCalledWith({ logger }, { limit: 1 })
  })
})
