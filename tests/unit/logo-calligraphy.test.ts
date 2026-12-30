import { readFileSync } from 'node:fs'
import path from 'node:path'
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
  polylineLength,
  shouldPlayCalligraphy,
  strokeProgress,
} from '../../src/lib/logo-calligraphy'
import { STROKE_CUES } from '../../src/lib/logo-paint'
import { LOGO_LEAVES, LOGO_ROSEBUD, LOGO_STROKES, LOGO_VIEWBOX } from '../../src/components/logoWritePaths'

const ROOT = path.resolve(__dirname, '../..')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const LAYOUT = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')
const PLAY_SCRIPT = readFileSync(path.join(ROOT, 'src/components/LogoPlayScript.tsx'), 'utf8')
const BLOOM_LOGO = readFileSync(path.join(ROOT, 'src/components/BloomLogo.tsx'), 'utf8')

describe('hero calligraphy animation', () => {
  it('writes letters first, then vine and rosebud, then settles on the original artwork', () => {
    expect(calligraphyPhaseAt(400)).toBe('write')
    expect(calligraphyPhaseAt(700)).toBe('write')
    expect(calligraphyPhaseAt(LOGO_VINE_START_MS + 20)).toBe('vine')
    expect(calligraphyPhaseAt(1200)).toBe('vine')
    expect(calligraphyPhaseAt(1700)).toBe('bloom')
    expect(calligraphyPhaseAt(2100)).toBe('bloom')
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
    expect(LOGO_STROKES.R.length).toBeGreaterThanOrEqual(2)
    expect(LOGO_STROKES.ose.length).toBe(3)
    expect(LOGO_STROKES.vine[0].d.startsWith('M ')).toBe(true)
    expect(LOGO_STROKES.dot[0].points[0]).toEqual([284, 108])
    expect(LOGO_LEAVES.length).toBeGreaterThanOrEqual(8)
    expect(LOGO_ROSEBUD.cx).toBeGreaterThan(740)
  })

  it('eases stroke progress with a continuous cubic curve and soft pen fades', () => {
    expect(cubicBezier(0, 0.22, 0.18, 0.78, 0.82)).toBe(0)
    expect(cubicBezier(1, 0.22, 0.18, 0.78, 0.82)).toBe(1)
    expect(easeStroke(0.5)).toBeGreaterThan(0.45)
    expect(easeStroke(0.5)).toBeLessThan(0.55)
    expect(easeStroke(0.95) - easeStroke(0.9)).toBeGreaterThan(0.03)
    expect(strokeProgress(0, 0, 200)).toBe(0)
    expect(strokeProgress(200, 0, 200)).toBe(1)
    expect(strokeProgress(100, 0, 200)).toBeGreaterThan(0.45)
    expect(penOpacityAt(0)).toBe(0)
    expect(penOpacityAt(1)).toBe(0)
    expect(penOpacityAt(0.5)).toBe(1)
    expect(penOpacityAt(0.05)).toBeGreaterThan(0)
    expect(penOpacityAt(0.05)).toBeLessThan(1)
    expect(penOpacityAt(0.95, false)).toBe(1)
  })

  it('keeps letter cues overlapping so R flows into ose without a dead stall', () => {
    const letterCues = STROKE_CUES.filter((cue) =>
      cue.group === 'L' || cue.group === 'eisel' || cue.group === 'dot' || cue.group === 'R' || cue.group === 'ose',
    )
    expect(letterCues.length).toBeGreaterThan(8)
    for (let i = 1; i < letterCues.length; i += 1) {
      const current = letterCues[i]
      const previous = letterCues[i - 1]
      if (!current || !previous) throw new Error('Expected letter stroke cues')
      expect(current.start).toBeLessThanOrEqual(previous.end)
    }
    const rCues = letterCues.filter((cue) => cue.group === 'R')
    const oseStart = letterCues.find((cue) => cue.group === 'ose')
    const rEnd = Math.max(...rCues.map((cue) => cue.end))
    expect(rCues.length).toBe(2)
    const rStroke = LOGO_STROKES.R[0]
    if (!rStroke) throw new Error('Expected an R stroke')
    expect(polylineLength(rStroke.points)).toBeLessThan(1000)
    expect(oseStart).toBeDefined()
    if (!oseStart) throw new Error('Expected an ose stroke cue')
    expect(oseStart.start).toBeLessThan(rEnd)
    expect(rEnd - oseStart.start).toBeGreaterThan(24)
    const lastCue = letterCues[letterCues.length - 1]
    if (!lastCue) throw new Error('Expected a final letter cue')
    expect(lastCue.end).toBeLessThan(LOGO_WRITE_END_MS)
  })

  it('hides the hero wordmark from first paint until calligraphy writing starts', () => {
    expect(GLOBALS).toContain(
      'html[data-logo-play] .lr-logo-hero.lr-logo-replay .lr-logo-img',
    )
    expect(GLOBALS).toContain('opacity: 0;')
    expect(GLOBALS).not.toContain('lr-logo-static-fallback')
    expect(GLOBALS).toContain(
      'html[data-logo-fallback] .lr-logo-hero.lr-logo-replay:not(.is-writing):not(.is-settled) .lr-logo-img',
    )
    expect(GLOBALS).toContain('.lr-logo-hero.lr-logo-replay.is-writing .lr-logo-img')
    expect(GLOBALS).toContain('.lr-logo-hero.lr-logo-replay.is-settled .lr-logo-img')
    expect(GLOBALS).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*html\[data-logo-play\] \.lr-logo-hero\.lr-logo-replay \.lr-logo-img \{\s*opacity: 1;\s*animation: none;/,
    )
    expect(GLOBALS.includes('\u2014')).toBe(false)
  })

  it('sets data-logo-play from a blocking head script before the hero paints', () => {
    expect(LAYOUT).toContain('<head>')
    expect(LAYOUT).toContain('<LogoPlayScript />')
    expect(LAYOUT.indexOf('<LogoPlayScript />')).toBeLessThan(LAYOUT.indexOf('<body'))
    expect(PLAY_SCRIPT).toContain("setAttribute('data-logo-play','1')")
    expect(PLAY_SCRIPT).toContain("sessionStorage.getItem('lr-logo-calligraphy')!=='1'")
    expect(PLAY_SCRIPT).toContain("prefers-reduced-motion: reduce")
    const delay = PLAY_SCRIPT.match(/data-logo-fallback','1'\)\}\},(\d+)\)/)
    expect(delay).not.toBeNull()
    if (!delay?.[1]) throw new Error('Expected a logo fallback delay')
    expect(Number(delay[1])).toBeGreaterThanOrEqual(8000)
    expect(PLAY_SCRIPT).toContain("getAttribute('data-logo-script')!=='1'")
    expect(BLOOM_LOGO).toContain("setAttribute('data-logo-script', '1')")
    expect(BLOOM_LOGO).toContain('window.clearTimeout(window.__lrLogoFallbackTimer)')
    expect(BLOOM_LOGO).toContain('markLogoScriptLoaded()')
    expect(PLAY_SCRIPT).not.toContain('useServerInsertedHTML')
    expect(PLAY_SCRIPT.includes('\u2014')).toBe(false)
  })

  it('keeps the static hero image mounted for layout space and reasserts play before paint', () => {
    expect(BLOOM_LOGO).toContain('<StaticWordmark />')
    expect(BLOOM_LOGO).toContain('useLayoutEffect')
    expect(BLOOM_LOGO).toContain("className=\"lr-logo-img\"")
    expect(BLOOM_LOGO).toContain('is-settled')
    expect(BLOOM_LOGO.includes('\u2014')).toBe(false)
  })
})
