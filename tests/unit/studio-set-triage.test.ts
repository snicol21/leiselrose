import { describe, expect, it } from 'vitest'
import {
  filterStudioSets,
  resolveStudioSetTriageFilter,
  studioSetCleanupChips,
  studioSetTriageCounts,
  toggleStudioSetTriageFilter,
} from '../../src/lib/studio-set-triage'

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

  it('hides cleanup chips when nothing needs triage and no cleanup filter is active', () => {
    expect(studioSetCleanupChips('all', { all: 8, unassigned: 0, needsPhotos: 0 })).toEqual([])
  })

  it('shows All plus only the cleanup chips that still have work or are active', () => {
    expect(studioSetCleanupChips('all', { all: 8, unassigned: 2, needsPhotos: 0 })).toEqual([
      { id: 'all', label: 'All (8)' },
      { id: 'unassigned', label: 'Unassigned (2)' },
    ])
    expect(studioSetCleanupChips('needs-photos', { all: 8, unassigned: 0, needsPhotos: 0 })).toEqual([
      { id: 'all', label: 'All (8)' },
      { id: 'needs-photos', label: 'Needs photos (0)' },
    ])
  })

  it('resets a cleanup filter to All when that count drops to zero', () => {
    expect(resolveStudioSetTriageFilter('needs-photos', { unassigned: 1, needsPhotos: 0 })).toBe('all')
    expect(resolveStudioSetTriageFilter('unassigned', { unassigned: 0, needsPhotos: 2 })).toBe('all')
    expect(resolveStudioSetTriageFilter('unassigned', { unassigned: 2, needsPhotos: 0 })).toBe('unassigned')
  })

  it('toggles an active cleanup chip back to All', () => {
    expect(toggleStudioSetTriageFilter('all', 'unassigned')).toBe('unassigned')
    expect(toggleStudioSetTriageFilter('unassigned', 'unassigned')).toBe('all')
    expect(toggleStudioSetTriageFilter('needs-photos', 'all')).toBe('all')
  })
})
