import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  EMPTY_FINGER_PATH,
  EMPTY_NAIL_PATH,
  EMPTY_NAIL_ROSE_TRANSFORM,
  FOOTER_SIGNOFF_SESSION_KEY,
  highestMonthKey,
  isFeaturedSparkleTag,
  isRecentClient,
  isSameLocalDay,
  isStudioPath,
  isSuccessToastMessage,
  prefersReducedMotion,
  readSessionFlag,
  scrollProgress,
  shouldPlayDraw,
  uploadProgressRatio,
  writeSessionFlag,
} from '../../src/lib/rose-draw'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

const CSS = read('src/components/rose-draw.css')
const EMPTY = read('src/components/EmptyNailSketch.tsx')
const HEART = read('src/components/HeartButton.tsx')
const HOME = read('src/app/(frontend)/(home)/page.tsx')
const LOOKBOOK = read('src/app/(frontend)/lookbook/(index)/page.tsx')
const MY_NAILS = read('src/app/(frontend)/my-nails/page.tsx')
const RECEIPT = read('src/app/(frontend)/receipt/[shareToken]/page.tsx')
const FOOTER = read('src/components/SiteFooterClient.tsx')
const BACK_TO_TOP = read('src/components/BackToTop.tsx')
const STUDIO_HOME = read('src/app/(frontend)/studio/(index)/page.tsx')

describe('rose draw helpers', () => {
  it('skips motion when reduced motion is requested', () => {
    expect(prefersReducedMotion({ matches: true })).toBe(true)
    expect(prefersReducedMotion({ matches: false })).toBe(false)
    expect(shouldPlayDraw({ reducedMotion: true })).toBe(false)
    expect(shouldPlayDraw({ reducedMotion: false })).toBe(true)
  })

  it('reads and writes the session flag without throwing when storage is missing', () => {
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
    }
    expect(readSessionFlag(FOOTER_SIGNOFF_SESSION_KEY, storage)).toBe(false)
    writeSessionFlag(FOOTER_SIGNOFF_SESSION_KEY, storage)
    expect(readSessionFlag(FOOTER_SIGNOFF_SESSION_KEY, storage)).toBe(true)
    expect(readSessionFlag(FOOTER_SIGNOFF_SESSION_KEY, null)).toBe(false)
    writeSessionFlag(FOOTER_SIGNOFF_SESSION_KEY, null)
  })

  it('maps scroll position onto a 0 to 1 progress ring', () => {
    expect(scrollProgress(0, 2000, 800)).toBe(0)
    expect(scrollProgress(600, 2000, 800)).toBe(0.5)
    expect(scrollProgress(1200, 2000, 800)).toBe(1)
    expect(scrollProgress(40, 400, 800)).toBe(0)
  })

  it('keeps the footer sign-off off Studio routes and marks success toasts', () => {
    expect(isStudioPath('/studio')).toBe(true)
    expect(isStudioPath('/studio/sets')).toBe(true)
    expect(isStudioPath('/lookbook')).toBe(false)
    expect(isSuccessToastMessage('Set saved · Peach Glass')).toBe(true)
    expect(isSuccessToastMessage('Could not mark activity read. Try again.')).toBe(false)
  })

  it('marks featured sparkle tags, recent clients, and the top earnings month', () => {
    expect(isFeaturedSparkleTag('Gel-X')).toBe(true)
    expect(isFeaturedSparkleTag('chrome')).toBe(false)
    expect(isRecentClient(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString())).toBe(true)
    expect(isRecentClient(new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString())).toBe(false)
    expect(highestMonthKey([{ key: '2026-11', receivedCents: 100 }, { key: '2026-12', receivedCents: 240 }])).toBe(
      '2026-12',
    )
    expect(
      highestMonthKey([
        { key: '2026-12', receivedCents: 240 },
        { key: '2026-10', receivedCents: 240 },
        { key: '2026-11', receivedCents: 100 },
      ]),
    ).toBe('2026-10')
    expect(uploadProgressRatio(1, 2, 0.5)).toBe(0.75)
    expect(isSameLocalDay(new Date())).toBe(true)
  })
})

describe('rose line-art markup', () => {
  it('uses a soft oval nail past the fingertip with the rose centered on the nail', () => {
    expect(EMPTY_FINGER_PATH).toBe('M30 108 V52 a20 20 0 0 1 40 0 V108')
    expect(EMPTY_NAIL_PATH).toBe('M38 58 C38 40, 43 26, 50 26 C57 26, 62 40, 62 58 C62 65, 38 65, 38 58z')
    expect(EMPTY_NAIL_ROSE_TRANSFORM).toBe('translate(50 44) scale(.42) translate(-30 -28)')
    expect(EMPTY).toContain('EMPTY_NAIL_PATH')
    expect(EMPTY).toContain('EMPTY_NAIL_ROSE_TRANSFORM')
    expect(EMPTY).not.toContain('M37 62 C37 40, 44 20, 50 6')
  })

  it('draws strokes with pathLength, reserved space, and reduced-motion final state', () => {
    expect(CSS).toContain('stroke-dasharray: 1')
    expect(CSS).toContain('stroke-dashoffset: 1')
    expect(CSS).toContain('cubic-bezier(0.45, 0.05, 0.25, 1)')
    expect(CSS).toContain('pointer-events: none')
    expect(CSS).toContain('@media (prefers-reduced-motion: reduce)')
    expect(CSS).toContain('stroke-dashoffset: 0')
    expect(CSS).toContain('-webkit-tap-highlight-color: transparent')
    expect(CSS).toContain('padding: 0.08em 0.35em 0.12em 0.1em')
    expect(CSS).toContain('clip-path: inset(-0.2em -0.4em -0.25em -0.12em)')
    expect(read('src/components/RoseDraw.tsx')).toContain('pathLength={1}')
    expect(read('src/components/RoseDraw.tsx')).toContain('aria-hidden="true"')
  })

  it('places the approved animations on public surfaces and leaves Studio headings alone', () => {
    expect(HOME).toContain('<SectionHeading')
    expect(HOME.match(/<SectionHeading/g)?.length).toBe(4)
    expect(LOOKBOOK).toContain('<PageHeading')
    expect(read('src/components/SectionHeading.tsx')).toContain('<RoseVineDivider />')
    expect(read('src/components/SectionHeading.tsx')).not.toContain('variant="vine"')
    expect(MY_NAILS).toContain('<PageHeading')
    expect(MY_NAILS).not.toContain('WelcomeBackStroke')
    expect(MY_NAILS).not.toContain('welcome-back-stroke')
    expect(read('src/components/RouteSkeletons.tsx')).not.toContain('welcome-back-stroke')
    expect(read('src/components/RouteSkeletons.tsx')).not.toContain('skeleton-welcome-stroke')
    expect(RECEIPT).toContain('<ReceiptThankYou />')
    expect(HEART).toContain('<FavoriteRoseBloom playId={bloomId} />')
    expect(HEART).toContain('if (nextLiked) setBloomId')
    expect(HEART).toContain('heart-count-clip')
    expect(read('src/components/FavoriteRoseBloom.tsx')).toContain('setHidden(true)')
    expect(CSS).toContain('.favorite-rose-bloom.is-fading')
    expect(CSS).toContain('@keyframes favorite-rose-fade')
    expect(FOOTER).toContain('<FooterSignOff />')
    expect(FOOTER).toContain('isStudioPath(pathname)')
    expect(BACK_TO_TOP).toContain('<BackToTopRing />')
    expect(STUDIO_HOME).not.toContain('RoseVineDivider')
    expect(STUDIO_HOME).not.toContain('portrait')
    expect(read('src/app/(frontend)/about/page.tsx')).toContain('<PageHeading')
    expect(read('src/components/LegalPolicyPage.tsx')).toContain('<PageHeading')
    expect(read('src/components/SectionHeading.tsx')).toContain('<RoseVineDivider />')
    expect(read('src/app/(frontend)/my-nails/page.tsx')).toContain('<PageHeading')
    expect(read('src/app/(frontend)/my-nails/page.tsx')).toContain('className="btn btn-ghost" href="/lookbook"')
    expect(read('src/app/(frontend)/my-nails/page.tsx')).not.toContain('btn btn-primary')
    expect(read('src/components/ClientNailsBoard.tsx')).toContain('className="btn btn-ghost" href="/lookbook"')
    expect(read('src/components/RouteSkeletons.tsx')).toContain('btn btn-ghost skeleton-btn-mirror">Browse the lookbook')
    expect(read('src/app/(frontend)/lookbook/[id]/page.tsx')).toContain('<PageHeading')
    expect(read('src/app/(frontend)/sets/[id]/page.tsx')).toContain('<PageHeading')
    expect(read('src/components/RoseDraw.tsx')).toContain("const ROSE_DRAW_ROOT_MARGIN = '0px 0px -18% 0px'")
    expect(read('src/lib/delayed-loading.ts')).toContain('LOADING_SHOW_DELAY_MS = 300')
    expect(read('src/app/(frontend)/invite/[token]/page.tsx')).toContain('<InviteWelcome />')
    expect(read('src/components/LoginForm.tsx')).toContain('autoComplete="one-time-code"')
    expect(read('src/components/LoginForm.tsx')).toContain('<OtpRoseTrace')
    expect(read('src/app/(frontend)/not-found.tsx')).toContain('Oops, this one chipped')
    expect(read('src/app/(frontend)/not-found.tsx')).toContain('Browse the lookbook')
  })

  it('keeps copy free of em dashes', () => {
    for (const source of [CSS, EMPTY, HEART, HOME, LOOKBOOK, MY_NAILS, RECEIPT, FOOTER, BACK_TO_TOP]) {
      expect(source.includes('\u2014')).toBe(false)
    }
  })
})
