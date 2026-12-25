import { describe, expect, it } from 'vitest'
import {
  LOGO_ANIMATION_MS,
  LOGO_SESSION_KEY,
  LOGO_SETTLE_MS,
  LOGO_VINE_START_MS,
  LOGO_WRITE_END_MS,
  calligraphyPhaseAt,
  isLetterPixel,
  isPeachPixel,
  isVineArtworkPixel,
  cubicBezier,
  easeStroke,
  penOpacityAt,
  shouldPlayCalligraphy,
  strokeProgress,
} from '../../src/lib/logo-calligraphy'
import { LOGO_LEAVES, LOGO_ROSEBUD, LOGO_STROKES, LOGO_VIEWBOX } from '../../src/components/logoWritePaths'

describe('hero calligraphy animation', () => {
  it('writes letters first, then vine and rosebud, then settles on the original artwork', () => {
    expect(calligraphyPhaseAt(400)).toBe('write')
    expect(calligraphyPhaseAt(1000)).toBe('write')
    expect(calligraphyPhaseAt(LOGO_VINE_START_MS + 20)).toBe('vine')
    expect(calligraphyPhaseAt(1800)).toBe('vine')
    expect(calligraphyPhaseAt(2200)).toBe('bloom')
    expect(calligraphyPhaseAt(2600)).toBe('bloom')
    expect(calligraphyPhaseAt(LOGO_SETTLE_MS)).toBe('settled')
    expect(LOGO_WRITE_END_MS).toBeLessThan(LOGO_SETTLE_MS)
    expect(LOGO_ANIMATION_MS).toBeGreaterThan(LOGO_SETTLE_MS)
    expect(LOGO_SESSION_KEY).toBe('lr-logo-calligraphy')
  })

  it('plays once per session and stays still when reduced motion is requested', () => {
    expect(shouldPlayCalligraphy({ reducedMotion: false, seenInSession: false })).toBe(true)
    expect(shouldPlayCalligraphy({ reducedMotion: false, seenInSession: true })).toBe(false)
    expect(shouldPlayCalligraphy({ reducedMotion: true, seenInSession: false })).toBe(false)
    expect(shouldPlayCalligraphy({ reducedMotion: false, seenInSession: true, forceReplay: true })).toBe(true)
  })

  it('keeps peach vine pixels out of the letter masks', () => {
    expect(isLetterPixel(249, 246, 243, 255)).toBe(true)
    expect(isPeachPixel(244, 178, 161, 255)).toBe(true)
    expect(isLetterPixel(244, 178, 161, 255)).toBe(false)
    expect(isPeachPixel(249, 246, 243, 255)).toBe(false)
    expect(isPeachPixel(213, 194, 187, 255)).toBe(false)
    expect(isLetterPixel(213, 194, 187, 255)).toBe(true)
  })

  it('keeps the cream flourish and leaf highlights on the vine layer', () => {
    expect(isVineArtworkPixel(108, 280, 249, 246, 243, 255)).toBe(true)
    expect(isVineArtworkPixel(400, 225, 249, 246, 243, 255)).toBe(true)
    expect(isVineArtworkPixel(775, 227, 244, 178, 161, 255)).toBe(true)
    expect(isVineArtworkPixel(86, 97, 249, 246, 243, 255)).toBe(false)
    expect(isVineArtworkPixel(56, 214, 249, 246, 243, 255)).toBe(false)
    expect(isVineArtworkPixel(480, 208, 249, 246, 243, 255)).toBe(false)
    expect(isVineArtworkPixel(284, 108, 249, 246, 243, 255)).toBe(false)
  })

  it('traces every calligraphy group in the 825 by 320 wordmark viewBox', () => {
    expect(LOGO_VIEWBOX).toBe('0 0 825 320')
    expect(LOGO_STROKES.L.length).toBeGreaterThanOrEqual(4)
    expect(LOGO_STROKES.eisel.length).toBe(5)
    expect(LOGO_STROKES.R.length).toBeGreaterThanOrEqual(3)
    expect(LOGO_STROKES.ose.length).toBe(3)
    expect(LOGO_STROKES.vine[0].d.startsWith('M ')).toBe(true)
    expect(LOGO_STROKES.dot[0].points[0]).toEqual([284, 108])
    expect(LOGO_LEAVES.length).toBeGreaterThanOrEqual(8)
    expect(LOGO_ROSEBUD.cx).toBeGreaterThan(740)
  })

  it('eases stroke progress with a continuous cubic curve and soft pen fades', () => {
    expect(cubicBezier(0, 0.33, 0, 0.2, 1)).toBe(0)
    expect(cubicBezier(1, 0.33, 0, 0.2, 1)).toBe(1)
    expect(easeStroke(0.5)).toBeGreaterThan(0.5)
    expect(strokeProgress(0, 0, 200)).toBe(0)
    expect(strokeProgress(200, 0, 200)).toBe(1)
    expect(strokeProgress(100, 0, 200)).toBeGreaterThan(0.5)
    expect(penOpacityAt(0)).toBe(0)
    expect(penOpacityAt(1)).toBe(0)
    expect(penOpacityAt(0.5)).toBe(1)
    expect(penOpacityAt(0.05)).toBeGreaterThan(0)
    expect(penOpacityAt(0.05)).toBeLessThan(1)
  })
})
