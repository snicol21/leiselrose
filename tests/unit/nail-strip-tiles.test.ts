import { describe, expect, it } from 'vitest'
import { STARTUP_SCHEMA_STATEMENTS } from '../../src/lib/schema'
import {
  defaultDetailStripTiles,
  detailStripFailureStatus,
  isDetailStripGeneratingStale,
  panDetailStripTile,
  parseDetailStripTiles,
  resolveDetailStripTilePhotoIndex,
} from '../../src/lib/nail-strip-tiles'
import { friendlyStripError, friendlyTileRenderError } from '../../src/lib/nail-strip-generate'

describe('detail strip tile specs', () => {
  it('parses saved crop specs and rejects incomplete rows', () => {
    expect(
      parseDetailStripTiles([
        { photoIndex: 0, photoId: 12, cx: 0.4, cy: 0.5, cropSize: 0.22, zoom: 1.1, rotation: -12 },
      ]),
    ).toEqual([
      { photoIndex: 0, photoId: 12, cx: 0.4, cy: 0.5, cropSize: 0.22, zoom: 1.1, rotation: -12 },
    ])
    expect(parseDetailStripTiles(null)).toBeNull()
    expect(parseDetailStripTiles([{ cx: 0.2 }])).toBeNull()
    expect(parseDetailStripTiles([])).toBeNull()
  })

  it('builds default crops for older sets that have no saved tiles', () => {
    const onePhoto = defaultDetailStripTiles([{ id: 4 }])
    expect(onePhoto).toHaveLength(5)
    expect(onePhoto[0]?.photoId).toBe(4)
    expect(onePhoto.every((tile) => tile.cropSize > 0 && tile.zoom === 1)).toBe(true)

    const many = defaultDetailStripTiles([{ id: 1 }, { id: 2 }, { id: 3 }])
    expect(many).toHaveLength(3)
    expect(many.map((tile) => tile.photoId)).toEqual([1, 2, 3])
  })

  it('resolves a tile photo by id before falling back to index', () => {
    const photos = [{ id: 8 }, { id: 9 }]
    expect(
      resolveDetailStripTilePhotoIndex(
        { photoIndex: 0, photoId: 9, cx: 0.5, cy: 0.5, cropSize: 0.2, zoom: 1, rotation: 0 },
        photos,
      ),
    ).toBe(1)
  })

  it('pans the crop with the drag so the nail follows the finger', () => {
    const tile = { photoIndex: 0, photoId: 4, cx: 0.5, cy: 0.5, cropSize: 0.28, zoom: 1, rotation: 0 }
    const view = { canvasWidth: 240, canvasHeight: 304, imageWidth: 1000, imageHeight: 1200 }
    const right = panDetailStripTile(tile, { dx: 24, dy: 0 }, view)
    const down = panDetailStripTile(tile, { dx: 0, dy: 30 }, view)
    expect(right.cx).toBeLessThan(tile.cx)
    expect(right.cy).toBe(tile.cy)
    expect(down.cy).toBeLessThan(tile.cy)
    expect(down.cx).toBe(tile.cx)
    expect(panDetailStripTile(tile, { dx: 0, dy: 0 }, view)).toEqual(tile)
  })
})

describe('stale generating unlock', () => {
  it('treats a generating run older than 3 minutes as timed out', () => {
    const now = Date.parse('2026-12-26T19:10:00.000Z')
    expect(
      isDetailStripGeneratingStale('generating', '2026-12-26T19:06:59.000Z', '2026-12-26T19:09:50.000Z', now),
    ).toBe(true)
    expect(
      isDetailStripGeneratingStale('generating', '2026-12-26T19:08:30.000Z', '2026-12-26T19:08:30.000Z', now),
    ).toBe(false)
    expect(isDetailStripGeneratingStale('ready', '2026-12-26T19:00:00.000Z', '2026-12-26T19:00:00.000Z', now)).toBe(
      false,
    )
  })

  it('falls back to updatedAt when a started timestamp is missing', () => {
    const now = Date.parse('2026-12-26T19:10:00.000Z')
    expect(isDetailStripGeneratingStale('generating', null, '2026-12-26T19:06:00.000Z', now)).toBe(true)
    expect(isDetailStripGeneratingStale('generating', null, null, now)).toBe(true)
  })

  it('restores ready when a previous strip image still exists', () => {
    expect(detailStripFailureStatus(true)).toBe('ready')
    expect(detailStripFailureStatus(false)).toBe('failed')
  })
})

describe('schema compatibility for tile specs', () => {
  it('adds nullable tile and started-at columns for existing rows', () => {
    expect(STARTUP_SCHEMA_STATEMENTS.some((statement) => statement.includes('detail_strip_tiles'))).toBe(true)
    expect(STARTUP_SCHEMA_STATEMENTS.some((statement) => statement.includes('detail_strip_started_at'))).toBe(true)
  })
})

describe('tile render errors', () => {
  it('keeps tile editor failures distinct from AI detection errors', () => {
    expect(friendlyTileRenderError(new Error('Choose between 1 and 5 nail tiles.'))).toBe(
      'Choose between 1 and 5 nail tiles.',
    )
    expect(friendlyStripError(new Error('Choose between 1 and 5 nail tiles.'))).toBe(
      'Choose between 1 and 5 nail tiles.',
    )
  })
})
