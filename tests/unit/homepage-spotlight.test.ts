import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HOMEPAGE_SPOTLIGHT,
  collectCustomSpotlightTags,
  countMatchingSpotlightSets,
  homepageSpotlightFromUnknown,
  homepageSpotlightIsDirty,
  homepageSpotlightSectionVisible,
  homepageSpotlightSeeAllHref,
  matchSpotlightSets,
  normalizeHomepageSpotlight,
  parseHomepageSpotlightPatch,
  saveSpotlightDisabled,
} from '../../src/lib/homepage-spotlight'
import type { PublicLookbookSet } from '../../src/lib/privacy'

const sets: PublicLookbookSet[] = [
  {
    id: '1',
    title: 'Holiday Chrome',
    shape: 'Almond',
    length: 'Medium',
    technique: 'Gel-X',
    colorTags: ['cherry'],
    vibeTags: ['glossy'],
    tags: ['christmas', 'chrome'],
    completedAt: '2026-12-20T00:00:00.000Z',
    leiselsPick: true,
    photos: [{ url: '/demo.png', alt: 'Holiday set' }],
  },
  {
    id: '2',
    title: 'Prom Night',
    shape: 'Coffin',
    length: 'Long',
    technique: 'Gel-X',
    colorTags: ['black'],
    vibeTags: ['prom'],
    tags: ['bold'],
    completedAt: '2026-12-18T00:00:00.000Z',
    leiselsPick: false,
    photos: [{ url: '/demo-2.png', alt: 'Prom set' }],
  },
  {
    id: '3',
    title: 'Cherry Gloss',
    shape: 'Oval',
    length: 'Short',
    technique: 'Gel Polish',
    colorTags: ['Cherry'],
    vibeTags: ['soft'],
    tags: ['pastel'],
    completedAt: '2026-12-12T00:00:00.000Z',
    leiselsPick: false,
    photos: [{ url: '/demo-3.png', alt: 'Cherry set' }],
  },
]

describe('homepage spotlight settings', () => {
  it('falls back to the default spotlight config when values are missing', () => {
    expect(normalizeHomepageSpotlight(null)).toEqual(DEFAULT_HOMEPAGE_SPOTLIGHT)
    expect(homepageSpotlightFromUnknown(undefined)).toEqual(DEFAULT_HOMEPAGE_SPOTLIGHT)
    expect(homepageSpotlightFromUnknown({})).toEqual(DEFAULT_HOMEPAGE_SPOTLIGHT)
    expect(
      homepageSpotlightFromUnknown({
        spotlightEnabled: null,
        spotlightTitle: '   ',
        spotlightTag: null,
      }),
    ).toEqual(DEFAULT_HOMEPAGE_SPOTLIGHT)
  })

  it('keeps an explicit off toggle, trims the title, and allows a custom tag', () => {
    expect(
      normalizeHomepageSpotlight({
        spotlightEnabled: false,
        spotlightTitle: "  Valentine's Spotlight  ",
        spotlightTag: '  prom  ',
      }),
    ).toEqual({
      spotlightEnabled: false,
      spotlightTitle: "Valentine's Spotlight",
      spotlightTag: 'prom',
    })
  })

  it('matches preset studio tags and custom color or vibe tags case-insensitively', () => {
    expect(matchSpotlightSets(sets, 'chrome').map((set) => set.id)).toEqual(['1'])
    expect(matchSpotlightSets(sets, 'CHERRY').map((set) => set.id)).toEqual(['1', '3'])
    expect(matchSpotlightSets(sets, 'prom').map((set) => set.id)).toEqual(['2'])
    expect(countMatchingSpotlightSets(sets, 'holiday')).toBe(1)
  })

  it('falls back to seasonal studio tags when holiday has no direct matches', () => {
    const seasonalOnly = [{ ...sets[0], tags: ['christmas'], colorTags: [], vibeTags: [] }]
    expect(matchSpotlightSets(seasonalOnly, 'holiday').map((set) => set.id)).toEqual(['1'])
  })

  it('builds a dynamic See all href from the saved tag', () => {
    expect(homepageSpotlightSeeAllHref('holiday')).toBe('/lookbook?tag=holiday')
    expect(homepageSpotlightSeeAllHref('soft glam')).toBe('/lookbook?tag=soft%20glam')
    expect(homepageSpotlightSeeAllHref('')).toBe('/lookbook')
    expect(homepageSpotlightSeeAllHref('   ')).toBe('/lookbook')
  })

  it('hides the homepage section when the spotlight is turned off', () => {
    expect(homepageSpotlightSectionVisible({ spotlightEnabled: false }, sets)).toBe(false)
    expect(homepageSpotlightSectionVisible({ spotlightEnabled: true }, sets)).toBe(true)
    expect(homepageSpotlightSectionVisible({ spotlightEnabled: true }, [])).toBe(false)
  })

  it('tracks Studio card dirty state against the saved baseline', () => {
    const saved = { ...DEFAULT_HOMEPAGE_SPOTLIGHT }
    expect(homepageSpotlightIsDirty(saved, saved)).toBe(false)
    expect(homepageSpotlightIsDirty(saved, { ...saved, spotlightEnabled: false })).toBe(true)
    expect(homepageSpotlightIsDirty(saved, { ...saved, spotlightTitle: 'Spring Pastels' })).toBe(true)
    expect(homepageSpotlightIsDirty(saved, { ...saved, spotlightTag: 'cherry' })).toBe(true)
    expect(saveSpotlightDisabled(false, false)).toBe(true)
    expect(saveSpotlightDisabled(true, false)).toBe(false)
    expect(saveSpotlightDisabled(true, true)).toBe(true)
  })

  it('collects custom color and vibe tags without preset studio tags', () => {
    expect(collectCustomSpotlightTags(sets)).toEqual(['black', 'cherry', 'glossy', 'prom', 'soft'])
  })

  it('returns clean validation errors for invalid spotlight patches', () => {
    expect(parseHomepageSpotlightPatch(null)).toEqual({
      ok: false,
      error: 'Send the spotlight settings as JSON.',
    })
    expect(parseHomepageSpotlightPatch({ spotlightEnabled: 'yes' })).toEqual({
      ok: false,
      error: 'Show spotlight on homepage must be true or false.',
    })
    expect(parseHomepageSpotlightPatch({ spotlightTitle: 12 })).toEqual({
      ok: false,
      error: 'Spotlight title must be text.',
    })
    expect(parseHomepageSpotlightPatch({ spotlightTag: 'x'.repeat(41) }).ok).toBe(false)
    expect(parseHomepageSpotlightPatch({ spotlightTag: 'prom' })).toEqual({
      ok: true,
      data: { spotlightTag: 'prom' },
    })
  })
})
