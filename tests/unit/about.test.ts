import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ABOUT_FAVORITE_STYLES,
  ABOUT_INTRO,
  ABOUT_INVITE_NOTE,
  ABOUT_PAGE_TITLE,
  ABOUT_STORY_PLACEHOLDER,
  ABOUT_SUBTITLE,
  ABOUT_TITLE,
} from '../../src/lib/about-copy'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

const PAGE = read('src/app/(frontend)/about/page.tsx')
const CSS = read('src/app/(frontend)/about/about.css')
const COPY = read('src/lib/about-copy.ts')
const INVITE = read('src/components/AboutInviteNote.tsx')
const FOOTER = read('src/components/SiteFooterClient.tsx')
const HEADER = read('src/components/SiteHeaderClient.tsx')
const STUDIO_NAV = read('src/components/StudioNav.tsx')

describe('public about page', () => {
  it('keeps the approved about copy in one editable module', () => {
    expect(ABOUT_TITLE).toBe('Meet Leisel')
    expect(ABOUT_SUBTITLE).toBe('the artist behind Leisel Rose')
    expect(ABOUT_INTRO).toBe('Hand-painted sets, made with care, one client at a time.')
    expect(ABOUT_STORY_PLACEHOLDER).toBe('Her story is coming soon.')
    expect([...ABOUT_FAVORITE_STYLES]).toEqual(['Gel-X', '3D art', 'French', 'Chrome', 'Y2K'])
    expect(ABOUT_INVITE_NOTE).toBe(
      'Leisel books by invite only. If a friend is already a client, ask them for the friend invite link on their page.',
    )
    expect(ABOUT_PAGE_TITLE).toBe('About | Leisel Rose')
    expect(PAGE).toContain("from '@/lib/about-copy'")
    expect(PAGE).toContain('ABOUT_STORY_PLACEHOLDER')
    expect(PAGE).toContain('ABOUT_FAVORITE_STYLES')
    expect(PAGE).toContain('href="/lookbook"')
    expect(PAGE).toContain('ABOUT_PAGE_TITLE')
    expect(PAGE).toContain('fetchPriority="high"')
    expect(PAGE).toContain('loading="eager"')
  })

  it('adds About to the footer without changing header pills or Studio nav', () => {
    expect(FOOTER).toContain('href="/about"')
    expect(FOOTER).toContain('About')
    expect(FOOTER.indexOf('href="/lookbook"')).toBeLessThan(FOOTER.indexOf('href="/my-nails"'))
    expect(FOOTER.indexOf('href="/my-nails"')).toBeLessThan(FOOTER.indexOf('href="/about"'))
    expect(FOOTER.indexOf('href="/about"')).toBeLessThan(FOOTER.indexOf('href="/studio"'))
    expect(HEADER).not.toContain('href="/about"')
    expect(HEADER).not.toContain('>About<')
    expect(STUDIO_NAV).not.toContain('/about')
  })

  it('reveals an invite note without collecting data', () => {
    expect(INVITE).toContain('aria-expanded={open}')
    expect(INVITE).toContain('aria-controls={noteId}')
    expect(INVITE).toContain('Close')
    expect(INVITE).not.toContain('<form')
    expect(INVITE).not.toContain('<input')
    expect(CSS).toContain('-webkit-tap-highlight-color: transparent')
    expect(CSS).toContain('prefers-reduced-motion: reduce')
    expect(CSS).toContain('#f4b2a1')
    expect(CSS).toContain('#0b0a0c')
  })

  it('keeps private details off the public about copy', () => {
    const sources = [PAGE, COPY, INVITE, CSS].join('\n').toLowerCase()
    expect(sources).not.toContain('13-year')
    expect(sources).not.toContain('years old')
    expect(sources).not.toContain('school')
    expect(sources).not.toContain('last name')
    expect(sources.includes('\u2014')).toBe(false)
  })
})
