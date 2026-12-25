import { describe, expect, it } from 'vitest'
import {
  filterStudioSets,
  groupMergeCandidates,
  mergeCandidateMatchesQuery,
  mergeSets,
  parseSourceSetId,
  studioSetTriageCounts,
  toMergeCandidate,
  type MergeableSet,
  type MergeCandidate,
} from '../../src/lib/merge-sets'

function visit(partial: Partial<MergeableSet> = {}): MergeableSet {
  return {
    id: 10,
    title: 'December 2026 Visit: Lina',
    notes: 'Charged $30 + $5 tip. Month only from 2026 nails.pdf, day TBD',
    paymentNotes: 'Gave $35',
    completedAt: '2026-12-15T12:00:00.000Z',
    shape: '',
    length: '',
    technique: '',
    tags: [],
    colorTags: [],
    vibeTags: [],
    featuredInLookbook: false,
    leiselsPick: false,
    clientId: 4,
    clientName: 'Lina',
    priceCents: 3500,
    durationMinutes: null,
    photoIds: [],
    detailStripId: null,
    ...partial,
  }
}

function photoSet(partial: Partial<MergeableSet> = {}): MergeableSet {
  return {
    id: 71,
    title: 'Christmas Storybook',
    notes: 'Holiday shimmer',
    paymentNotes: '',
    completedAt: '2026-12-24T12:00:00.000Z',
    shape: 'Almond',
    length: 'Medium',
    technique: 'Gel-X',
    tags: ['christmas', 'holiday'],
    colorTags: ['red', 'gold'],
    vibeTags: ['glossy'],
    featuredInLookbook: true,
    leiselsPick: true,
    clientId: null,
    clientName: null,
    priceCents: 0,
    durationMinutes: 90,
    photoIds: [201, 202],
    detailStripId: 301,
    ...partial,
  }
}

function candidate(partial: Partial<MergeCandidate> & Pick<MergeCandidate, 'id' | 'title'>): MergeCandidate {
  return {
    notes: '',
    paymentNotes: '',
    completedAt: '2026-12-15T12:00:00.000Z',
    clientId: null,
    clientName: null,
    priceCents: 0,
    photoCount: 0,
    photoUrl: null,
    photoAlt: partial.title,
    ...partial,
  }
}

describe('mergeSets', () => {
  it('merges a photo-less paid visit with an unassigned photo set', () => {
    const merged = mergeSets(visit(), photoSet())
    expect(merged.title).toBe('Christmas Storybook')
    expect(merged.clientId).toBe(4)
    expect(merged.priceCents).toBe(3500)
    expect(merged.completedAt).toBe('2026-12-15T12:00:00.000Z')
    expect(merged.photoIds).toEqual([201, 202])
    expect(merged.detailStripId).toBe(301)
    expect(merged.shape).toBe('Almond')
    expect(merged.length).toBe('Medium')
    expect(merged.technique).toBe('Gel-X')
    expect(merged.durationMinutes).toBe(90)
    expect(merged.tags).toEqual(['christmas', 'holiday'])
    expect(merged.colorTags).toEqual([{ tag: 'red' }, { tag: 'gold' }])
    expect(merged.vibeTags).toEqual([{ tag: 'glossy' }])
    expect(merged.featuredInLookbook).toBe(true)
    expect(merged.leiselsPick).toBe(true)
    expect(merged.notes).toContain('Charged $30 + $5 tip')
    expect(merged.notes).toContain('Holiday shimmer')
    expect(merged.notes.includes('\n')).toBe(true)
    expect(merged.paymentNotes).toBe('Gave $35')
  })

  it('merges an unassigned photo set with a photo-less paid visit', () => {
    const merged = mergeSets(photoSet(), visit())
    expect(merged.title).toBe('Christmas Storybook')
    expect(merged.clientId).toBe(4)
    expect(merged.priceCents).toBe(3500)
    expect(merged.completedAt).toBe('2026-12-15T12:00:00.000Z')
    expect(merged.photoIds).toEqual([201, 202])
    expect(merged.detailStripId).toBe(301)
    expect(merged.shape).toBe('Almond')
    expect(merged.featuredInLookbook).toBe(true)
    expect(merged.notes).toBe('Holiday shimmer\nCharged $30 + $5 tip. Month only from 2026 nails.pdf, day TBD')
    expect(merged.paymentNotes).toBe('Gave $35')
  })

  it('dedupes photos by media id and keeps the target cover first', () => {
    const merged = mergeSets(
      photoSet({ photoIds: [201, 202, 203] }),
      photoSet({ id: 72, photoIds: [202, 204, 201] }),
    )
    expect(merged.photoIds).toEqual([201, 202, 203, 204])
  })

  it('uses source photos as the gallery when the target has none', () => {
    const merged = mergeSets(visit(), photoSet({ photoIds: [9, 8, 9] }))
    expect(merged.photoIds).toEqual([9, 8])
  })

  it('unions tags and keeps target values when both sides are set', () => {
    const merged = mergeSets(
      visit({
        tags: ['minimal'],
        colorTags: ['Nude'],
        vibeTags: ['soft'],
        shape: 'Square',
        featuredInLookbook: false,
        leiselsPick: false,
        notes: 'Same note',
        paymentNotes: 'Cash',
      }),
      photoSet({
        tags: ['minimal', 'christmas'],
        colorTags: ['nude', 'gold'],
        vibeTags: ['soft', 'glossy'],
        featuredInLookbook: true,
        leiselsPick: true,
        notes: 'Same note',
        paymentNotes: 'Cash',
      }),
    )
    expect(merged.tags).toEqual(['minimal', 'christmas'])
    expect(merged.colorTags).toEqual([{ tag: 'Nude' }, { tag: 'gold' }])
    expect(merged.vibeTags).toEqual([{ tag: 'soft' }, { tag: 'glossy' }])
    expect(merged.shape).toBe('Square')
    expect(merged.notes).toBe('Same note')
    expect(merged.paymentNotes).toBe('Cash')
    expect(merged.featuredInLookbook).toBe(true)
    expect(merged.leiselsPick).toBe(true)
  })

  it('keeps target price and date when both sets are client visits', () => {
    const merged = mergeSets(
      visit({ priceCents: 4000, completedAt: '2026-11-15T12:00:00.000Z' }),
      visit({ id: 11, priceCents: 5000, completedAt: '2026-10-15T12:00:00.000Z', clientId: 8 }),
    )
    expect(merged.priceCents).toBe(4000)
    expect(merged.completedAt).toBe('2026-11-15T12:00:00.000Z')
    expect(merged.clientId).toBe(4)
    expect(merged.title).toBe('December 2026 Visit: Lina')
  })

  it('fills price from the source when the target has none', () => {
    const merged = mergeSets(photoSet({ priceCents: 0 }), visit({ priceCents: 4500 }))
    expect(merged.priceCents).toBe(4500)
  })
})

describe('merge candidate helpers', () => {
  it('rejects a missing or matching source set id', () => {
    expect(parseSourceSetId(undefined, 10).error).toMatch(/another set/)
    expect(parseSourceSetId(10, 10).error).toMatch(/different set/)
    expect(parseSourceSetId('71', 10).id).toBe(71)
  })

  it('searches title, client, date, and notes', () => {
    const set = candidate({
      id: 71,
      title: 'Christmas Storybook',
      clientName: 'Lina',
      notes: 'Holiday shimmer',
      completedAt: '2026-12-24T12:00:00.000Z',
    })
    expect(mergeCandidateMatchesQuery(set, 'storybook')).toBe(true)
    expect(mergeCandidateMatchesQuery(set, 'lina')).toBe(true)
    expect(mergeCandidateMatchesQuery(set, 'Dec 24')).toBe(true)
    expect(mergeCandidateMatchesQuery(set, 'holiday')).toBe(true)
    expect(mergeCandidateMatchesQuery(set, 'coffin')).toBe(false)
  })

  it('groups unassigned photo sets first when the current set has no photos', () => {
    const grouped = groupMergeCandidates(
      { id: 10, clientId: 4, photoCount: 0 },
      [
        candidate({ id: 10, title: 'December 2026 Visit: Lina', clientId: 4, photoCount: 0 }),
        candidate({ id: 71, title: 'Christmas Storybook', photoCount: 2 }),
        candidate({ id: 22, title: 'Assigned chrome', clientId: 8, clientName: 'Riley', photoCount: 1 }),
      ],
    )
    expect(grouped[0]?.title).toBe('Unassigned photo sets')
    expect(grouped[0]?.sets.map((set) => set.id)).toEqual([71])
    expect(grouped[1]?.sets.map((set) => set.id)).toEqual([22])
  })

  it('groups photo-less client visits first when the current set has no client', () => {
    const grouped = groupMergeCandidates(
      { id: 71, clientId: null, photoCount: 2 },
      [
        candidate({ id: 71, title: 'Christmas Storybook', photoCount: 2 }),
        candidate({
          id: 10,
          title: 'December 2026 Visit: Lina',
          clientId: 4,
          clientName: 'Lina',
          photoCount: 0,
          priceCents: 3500,
        }),
        candidate({ id: 22, title: 'Assigned chrome', clientId: 8, clientName: 'Riley', photoCount: 1 }),
        candidate({ id: 68, title: 'Storybook Character Mix', photoCount: 2 }),
      ],
    )
    expect(grouped.map((group) => group.title)).toEqual([
      'Photo-less client visits',
      'Other client visits',
      'Other sets',
    ])
    expect(grouped[0]?.sets.map((set) => set.id)).toEqual([10])
    expect(grouped[1]?.sets.map((set) => set.id)).toEqual([22])
    expect(grouped[2]?.sets.map((set) => set.id)).toEqual([68])
  })

  it('groups suggested matches first for a client photo set', () => {
    const grouped = groupMergeCandidates(
      { id: 22, clientId: 8, photoCount: 1 },
      [
        candidate({ id: 22, title: 'Assigned chrome', clientId: 8, photoCount: 1 }),
        candidate({ id: 23, title: 'Same client visit', clientId: 8, photoCount: 0 }),
        candidate({ id: 71, title: 'Christmas Storybook', photoCount: 2 }),
        candidate({ id: 10, title: 'Other client visit', clientId: 4, photoCount: 0 }),
      ],
    )
    expect(grouped[0]?.title).toBe('Suggested matches')
    expect(grouped[0]?.sets.map((set) => set.id)).toEqual([23, 71])
    expect(grouped[1]?.sets.map((set) => set.id)).toEqual([10])
  })
})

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

  it('builds merge candidates from studio set records', () => {
    expect(
      toMergeCandidate({
        id: 71,
        title: 'Christmas Storybook',
        notes: '',
        paymentNotes: '',
        completedAt: '2026-12-24T12:00:00.000Z',
        clientId: null,
        clientName: null,
        priceCents: 0,
        photos: [{ url: '/photo.jpg', alt: 'Cover' }],
      }),
    ).toMatchObject({ photoCount: 1, photoUrl: '/photo.jpg', photoAlt: 'Cover' })
  })
})
