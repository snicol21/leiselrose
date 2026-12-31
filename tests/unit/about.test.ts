import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ABOUT_CLOSING,
  ABOUT_CLOSING_AFTER,
  ABOUT_CLOSING_BEFORE,
  ABOUT_CLOSING_HREF,
  ABOUT_CLOSING_LINK,
  ABOUT_PAGE_DESCRIPTION,
  ABOUT_PAGE_TITLE,
  ABOUT_SECTIONS,
  ABOUT_TITLE,
} from '../../src/lib/about-copy'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

const PAGE = read('src/app/(frontend)/about/page.tsx')
const CSS = read('src/app/(frontend)/about/about.css')
const COPY = read('src/lib/about-copy.ts')
const PORTRAIT = read('src/components/AboutPortrait.tsx')
const SKELETON = read('src/components/RouteSkeletons.tsx')
const FOOTER = read('src/components/SiteFooterClient.tsx')
const HEADER = read('src/components/SiteHeaderClient.tsx')
const STUDIO_NAV = read('src/components/StudioNav.tsx')

describe('public about page', () => {
  it('keeps the approved about copy in one editable module', () => {
    expect(ABOUT_TITLE).toBe("Hi, I'm Leisel!")
    expect(ABOUT_SECTIONS.map((section) => section.heading)).toEqual([
      "Hi, I'm Leisel!",
      'Why I love it',
      'What I love making',
      'Your visit',
      'A little about me',
    ])
    expect(ABOUT_SECTIONS[0]?.body).toBe(
      "I fell in love with nails watching my mom do hers. I thought it was the coolest thing ever, and I've been painting ever since.",
    )
    expect(ABOUT_SECTIONS[1]?.body).toBe(
      'Nails are my favorite way to make art. Every set is a chance to create something unique, made just for you. And honestly, the best part is the company. I love chatting with my clients and getting to know them while I work.',
    )
    expect(ABOUT_SECTIONS[2]?.body).toBe(
      "The more detail the better. Intricate patterns are my happy place. I'm always on Pinterest hunting for my next idea, and right now I'm itching to try more cat eye and lace designs. If you've been wanting one of those, I'm your girl.",
    )
    expect(ABOUT_SECTIONS[3]?.body).toBe(
      "You get salon-quality results without salon prices, and every set is customized to you with real precision. We'll find a great station on Pandora, talk, laugh, and make something you love. My goal is for you to love your nails as much as I do, and to want to show them off to everyone you know.",
    )
    expect(ABOUT_SECTIONS[4]?.body).toBe(
      'Three words that describe me are funny, carefree and creative. Fun fact: I love all things creepy. My own go-to look right now is polka dots with an eclectic mix.',
    )
    expect(ABOUT_CLOSING).toBe('Sets are by invite only, but you can browse my lookbook anytime.')
    expect(`${ABOUT_CLOSING_BEFORE}${ABOUT_CLOSING_LINK}${ABOUT_CLOSING_AFTER}`).toBe(ABOUT_CLOSING)
    expect(ABOUT_CLOSING_HREF).toBe('/lookbook')
    expect(ABOUT_CLOSING.toLowerCase()).not.toContain('book a set')
    expect(ABOUT_PAGE_DESCRIPTION.toLowerCase()).not.toContain('book')
    expect(ABOUT_PAGE_TITLE).toBe('About | Leisel Rose')
    expect(ABOUT_PAGE_DESCRIPTION).toBe(
      'Leisel fell in love with nails watching her mom. She paints intricate sets, cat eye, and lace, and loves chatting with clients while she works.',
    )
    expect(PAGE).toContain("from '@/lib/about-copy'")
    expect(PAGE).toContain('ABOUT_SECTIONS')
    expect(PAGE).toContain('ABOUT_CLOSING_LINK')
    expect(PAGE).toContain('ABOUT_CLOSING_HREF')
    expect(PAGE).not.toContain('Book a set')
    expect(PAGE).toContain('ABOUT_PAGE_TITLE')
    expect(PAGE).toContain('ABOUT_PAGE_DESCRIPTION')
    expect(PAGE).toContain('<AboutPortrait />')
    expect(PAGE).toContain('<RoseVineDivider />')
    expect(PAGE).toContain('rel="preload" as="video"')
    expect(PORTRAIT).toContain('fetchPriority="high"')
    expect(PORTRAIT).toContain('loading="eager"')
    expect(SKELETON).toContain('ABOUT_SECTIONS')
    expect(SKELETON).toContain('ABOUT_CLOSING_LINK')
    expect(SKELETON).toContain('ABOUT_EYEBROW')
  })

  it('plays the portrait draw-on once in view and keeps a reserved still for reduced motion', () => {
    expect(COPY).toContain("/about/leisel-portrait-poster.png")
    expect(COPY).toContain("/about/leisel-portrait-draw.mp4")
    expect(COPY).toContain("/about/leisel-portrait-draw.webm")
    expect(existsSync(path.join(ROOT, 'public/about/leisel-portrait-poster.png'))).toBe(true)
    expect(statSync(path.join(ROOT, 'public/about/leisel-portrait-draw.mp4')).size).toBeGreaterThan(20_000)
    expect(statSync(path.join(ROOT, 'public/about/leisel-portrait-draw.mp4')).size).toBeLessThan(900_000)
    expect(PORTRAIT).toContain('playsInline')
    expect(PORTRAIT).toContain('muted')
    expect(PORTRAIT).toContain('controls={false}')
    expect(PORTRAIT).toContain('IntersectionObserver')
    expect(PORTRAIT).toContain('prefersReducedMotion')
    expect(PORTRAIT).toContain('video.loop = false')
    expect(PAGE).toContain("data-about-portrait-play")
    expect(CSS).toContain('aspect-ratio: 864 / 1152')
    expect(CSS).toContain('html[data-about-portrait-play] .about-hero-still')
    expect(CSS).toContain('.about-hero .about-hero-video')
    expect(CSS).toContain('position: absolute')
    expect(CSS).toContain('@media (prefers-reduced-motion: reduce)')
    expect(PORTRAIT).not.toContain('CrossingRoses')
    expect(PORTRAIT).not.toContain('WelcomeBackStroke')
    expect(PAGE).not.toContain('PhotoCornerFlourishes')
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

  it('keeps private details off the public about copy', () => {
    const aboutSkeleton = SKELETON.slice(
      SKELETON.indexOf('export function AboutPageSkeleton'),
      SKELETON.indexOf('export function LegalPageSkeleton'),
    )
    const sources = [PAGE, COPY, CSS, PORTRAIT, aboutSkeleton].join('\n').toLowerCase()
    expect(sources).not.toContain('13-year')
    expect(sources).not.toContain('years old')
    expect(sources).not.toContain('school')
    expect(sources).not.toContain('last name')
    expect(sources).not.toContain('book a set')
    expect(sources.includes('\u2014')).toBe(false)
  })
})
