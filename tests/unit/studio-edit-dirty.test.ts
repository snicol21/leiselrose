import { describe, expect, it } from 'vitest'
import {
  studioSetDetailsSnapshot,
  studioSetEditIsDirty,
  studioSetPhotosSnapshot,
  type StudioSetDetailsDraft,
} from '../../src/lib/studio-edit-dirty'

const details: StudioSetDetailsDraft = {
  title: 'Peach Glass Almonds',
  notes: 'Soft glam',
  completedAt: '2026-12-20',
  shape: 'Almond',
  length: 'Medium',
  technique: 'Gel-X',
  tags: ['bridal'],
  colorTags: ['peach'],
  vibeTags: ['glossy'],
  featuredInLookbook: true,
  leiselsPick: false,
  clientId: '12',
  price: '65.00',
  tip: '10.00',
}

describe('studio edit dirty tracking', () => {
  it('treats matching details and photos as clean', () => {
    const detailsSnap = studioSetDetailsSnapshot(details)
    const photosSnap = studioSetPhotosSnapshot([
      { key: '1', persistedId: 1, focalX: 50, focalY: 50, focalZoom: 1 },
    ])
    expect(studioSetEditIsDirty(detailsSnap, detailsSnap, photosSnap, photosSnap)).toBe(false)
  })

  it('flags title, notes, shape, length, service, tags, pricing, and visibility edits', () => {
    const saved = studioSetDetailsSnapshot(details)
    const photos = studioSetPhotosSnapshot([])
    const edits: StudioSetDetailsDraft[] = [
      { ...details, title: 'Updated title' },
      { ...details, notes: 'New notes' },
      { ...details, shape: 'Coffin' },
      { ...details, length: 'Long' },
      { ...details, technique: 'Builder gel' },
      { ...details, tags: ['bridal', 'party'] },
      { ...details, price: '70.00' },
      { ...details, featuredInLookbook: false },
    ]
    for (const edit of edits) {
      expect(studioSetEditIsDirty(saved, studioSetDetailsSnapshot(edit), photos, photos)).toBe(true)
    }
  })

  it('flags photo order, framing, added, and removed photos', () => {
    const detailsSnap = studioSetDetailsSnapshot(details)
    const saved = studioSetPhotosSnapshot([
      { key: '1', persistedId: 1, focalX: 50, focalY: 50, focalZoom: 1 },
      { key: '2', persistedId: 2, focalX: 40, focalY: 60, focalZoom: 1.2 },
    ])
    expect(
      studioSetEditIsDirty(
        detailsSnap,
        detailsSnap,
        saved,
        studioSetPhotosSnapshot([
          { key: '2', persistedId: 2, focalX: 40, focalY: 60, focalZoom: 1.2 },
          { key: '1', persistedId: 1, focalX: 50, focalY: 50, focalZoom: 1 },
        ]),
      ),
    ).toBe(true)
    expect(
      studioSetEditIsDirty(
        detailsSnap,
        detailsSnap,
        saved,
        studioSetPhotosSnapshot([
          { key: '1', persistedId: 1, focalX: 22, focalY: 50, focalZoom: 1 },
          { key: '2', persistedId: 2, focalX: 40, focalY: 60, focalZoom: 1.2 },
        ]),
      ),
    ).toBe(true)
    expect(
      studioSetEditIsDirty(
        detailsSnap,
        detailsSnap,
        saved,
        studioSetPhotosSnapshot([
          { key: '1', persistedId: 1, focalX: 50, focalY: 50, focalZoom: 1 },
          { key: '2', persistedId: 2, focalX: 40, focalY: 60, focalZoom: 1.2 },
          { key: 'draft-3', persistedId: null, focalX: 50, focalY: 50, focalZoom: 1 },
        ]),
      ),
    ).toBe(true)
    expect(
      studioSetEditIsDirty(
        detailsSnap,
        detailsSnap,
        saved,
        studioSetPhotosSnapshot([{ key: '1', persistedId: 1, focalX: 50, focalY: 50, focalZoom: 1 }]),
      ),
    ).toBe(true)
  })
})
