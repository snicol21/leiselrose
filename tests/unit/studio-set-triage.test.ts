import { describe, expect, it } from 'vitest'
import { filterStudioSets, studioSetTriageCounts } from '../../src/lib/studio-set-triage'

describe('studio set triage filters', () => {
  const sets = [
    { id: 1, clientId: 4, photos: [] },
    { id: 2, clientId: null, photos: [{ id: 9 }] },
    { id: 3, clientId: 8, photos: [{ id: 10 }] },
    { id: 4, clientId: null, photos: [] },
  ]

  it('counts and filters unassigned and photo-less sets', () => {
    expect(studioSetTriageCounts(sets)).toEqual({ all: 4, unassigned: 2, needsPhotos: 2 })
    expect(filterStudioSets(sets, 'all').map((set) => set.id)).toEqual([1, 2, 3, 4])
    expect(filterStudioSets(sets, 'unassigned').map((set) => set.id)).toEqual([2, 4])
    expect(filterStudioSets(sets, 'needs-photos').map((set) => set.id)).toEqual([1, 4])
  })
})
