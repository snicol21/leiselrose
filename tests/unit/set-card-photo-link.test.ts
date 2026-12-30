import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SetCard } from '../../src/components/SetCard'
import type { PublicLookbookSet } from '../../src/lib/privacy'

const ROOT = path.resolve(__dirname, '../..')
const SET_CARD = readFileSync(path.join(ROOT, 'src/components/SetCard.tsx'), 'utf8')
const CARD_PHOTO_ACTIONS = readFileSync(path.join(ROOT, 'src/components/CardPhotoActions.tsx'), 'utf8')
const HEART_BUTTON = readFileSync(path.join(ROOT, 'src/components/HeartButton.tsx'), 'utf8')
const FAVORITED_SETS = readFileSync(path.join(ROOT, 'src/components/FavoritedSetsStrip.tsx'), 'utf8')
const LOOKBOOK_PHOTOS = readFileSync(path.join(ROOT, 'src/components/LookbookPhotos.tsx'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

const sampleSet: PublicLookbookSet = {
  id: 'set-peach',
  title: 'Peach Glass Almonds',
  shape: 'Almond',
  length: 'Medium',
  technique: 'Gel-X',
  colorTags: ['peachy'],
  vibeTags: ['glossy'],
  tags: ['holiday'],
  completedAt: '2026-12-01T00:00:00.000Z',
  leiselsPick: true,
  photos: [
    {
      url: '/media/peach.jpg',
      alt: 'Peach glass almond set',
      cardUrl: '/media/peach-card.jpg',
    },
  ],
}

function renderCard(props: {
  href?: string
  editHref?: string
  sharePath?: string
}) {
  return renderToStaticMarkup(
    createElement(SetCard, {
      set: sampleSet,
      ...props,
    }),
  )
}

describe('SetCard photo tap target', () => {
  it('renders the card photo as a link to href and keeps Share and Edit outside that link', () => {
    const html = renderCard({
      href: '/lookbook/set-peach',
      editHref: '/studio/sets/set-peach',
      sharePath: '/sets/set-peach',
    })

    expect(html).toContain('class="photo-open"')
    expect(html).toContain('href="/lookbook/set-peach"')
    expect(html).toContain('aria-label="View Peach Glass Almonds"')
    expect(html).toMatch(
      /<a[^>]*class="photo-open"[^>]*href="\/lookbook\/set-peach"[^>]*>[\s\S]*?<img[^>]*class="card-photo"/,
    )
    expect(html).not.toMatch(/<button[^>]*class="photo-open"/)
    expect(html).not.toContain('photo-viewer')

    const photoLink = html.match(/<a[^>]*class="photo-open"[^>]*>[\s\S]*?<\/a>/)
    expect(photoLink?.[0]).toBeTruthy()
    expect(photoLink?.[0]).not.toContain('card-photo-actions')
    expect(photoLink?.[0]).not.toContain('Share set')
    expect(photoLink?.[0]).not.toContain('Edit set')

    expect(html).toContain('class="card-photo-actions"')
    expect(html).toContain('aria-label="Share set"')
    expect(html).toContain('href="/studio/sets/set-peach"')
    expect(html).toContain('aria-label="Edit set"')
    expect(html).toContain('class="card-link"')
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain('aria-label="Heart Peach Glass Almonds"')
    expect(html).not.toContain('heart-count')
    expect(html).not.toContain('card-heart-row')

    const photoActions = html.match(/<div class="card-photo-actions"[\s\S]*?<\/div>/)
    expect(photoActions?.[0]).toBeTruthy()
    expect(photoActions?.[0]).toContain('heart-toggle')
    expect(photoActions?.[0]).toContain('aria-label="Share set"')
    expect(photoActions?.[0]).toContain('aria-label="Edit set"')
    expect(photoActions?.[0]?.indexOf('heart-toggle')).toBeLessThan(
      photoActions?.[0]?.indexOf('aria-label="Share set"') ?? -1,
    )
    expect(photoActions?.[0]?.indexOf('aria-label="Share set"')).toBeLessThan(
      photoActions?.[0]?.indexOf('aria-label="Edit set"') ?? -1,
    )
    expect(photoLink?.[0]).not.toContain('heart-toggle')

    const cardLink = html.match(/<a[^>]*class="card-link"[^>]*>[\s\S]*?<\/a>/)
    expect(cardLink?.[0]).toBeTruthy()
    expect(cardLink?.[0]).not.toContain('heart-toggle')
  })

  it('keeps the PhotoViewer button fallback when href is omitted', () => {
    const html = renderCard({
      sharePath: '/sets/set-peach',
    })

    expect(html).toMatch(
      /<button[^>]*class="photo-open"[^>]*aria-label="View photos for Peach Glass Almonds"/,
    )
    expect(html).not.toMatch(/<a[^>]*class="photo-open"/)
    expect(html).not.toContain('href="/lookbook/set-peach"')
    expect(SET_CARD).toContain('onClick={() => setActive(0)}')
    expect(SET_CARD).toContain('<PhotoViewer')
    expect(SET_CARD).toContain('{!href && active != null ? (')
  })

  it('keeps LookbookPhotos opening PhotoViewer from detail-page photo buttons', () => {
    expect(LOOKBOOK_PHOTOS).toContain('className={layout === \'thumbs\' ? \'photo-open history-thumb-open\' : \'photo-open\'}')
    expect(LOOKBOOK_PHOTOS).toContain('onClick={() => setActive(index)}')
    expect(LOOKBOOK_PHOTOS).toContain('<PhotoViewer')
    expect(LOOKBOOK_PHOTOS).not.toContain('from \'next/link\'')
  })

  it('keeps photo-open layout rules for both buttons and links', () => {
    expect(GLOBALS).toMatch(/\.photo-open \{[\s\S]*?display: block;/)
    expect(GLOBALS).toMatch(/\.photo-open \{[\s\S]*?width: 100%;/)
    expect(GLOBALS).toMatch(/\.photo-open \{[\s\S]*?color: inherit;/)
    expect(GLOBALS).toMatch(/\.photo-open \{[\s\S]*?text-decoration: none;/)
    expect(GLOBALS).toContain('.card .photo-open,')
    expect(GLOBALS).toContain('border-radius: var(--radius) var(--radius) 0 0;')
    expect(SET_CARD).not.toContain('\u2014')
    expect(LOOKBOOK_PHOTOS).not.toContain('\u2014')
  })

  it('places the heart in the top-right photo actions beside Share', () => {
    expect(SET_CARD).toContain('setId={set.id}')
    expect(SET_CARD).not.toContain('card-heart-row')
    expect(CARD_PHOTO_ACTIONS).toContain('<HeartButton')
    expect(CARD_PHOTO_ACTIONS.indexOf('<HeartButton')).toBeLessThan(CARD_PHOTO_ACTIONS.indexOf('<ShareButton'))
    expect(CARD_PHOTO_ACTIONS.indexOf('<ShareButton')).toBeLessThan(CARD_PHOTO_ACTIONS.indexOf('<CardEditLink'))
    expect(HEART_BUTTON).toContain('event.preventDefault()')
    expect(HEART_BUTTON).toContain('event.stopPropagation()')
    expect(HEART_BUTTON).toContain('aria-pressed={liked}')
    expect(FAVORITED_SETS).toContain('<SetCard')
    expect(FAVORITED_SETS).toContain('<PickStrip size="compact">')
    expect(FAVORITED_SETS).toContain('size="compact"')
    expect(SET_CARD).toContain('display="card"')
    expect(FAVORITED_SETS).not.toContain('<HeartButton')
    expect(FAVORITED_SETS).not.toContain('card-heart-row')
    expect(SET_CARD).toContain('onHeartChange={onHeartChange}')
    expect(CARD_PHOTO_ACTIONS).toContain('onChange={onHeartChange}')
    expect(GLOBALS).toMatch(/\.card-photo-actions \{[\s\S]*?top: 10px;[\s\S]*?right: 10px;/)
    expect(GLOBALS).toMatch(/\.card-photo-actions \.heart-toggle \{[\s\S]*?width: 44px;[\s\S]*?height: 44px;/)
    expect(GLOBALS).toMatch(/\.card-photo-actions \.heart-toggle\.has-count \{[\s\S]*?width: auto;/)
    expect(GLOBALS).not.toContain('.card-heart-row')
    expect(SET_CARD).not.toContain('\u2014')
    expect(CARD_PHOTO_ACTIONS).not.toContain('\u2014')
    expect(HEART_BUTTON).not.toContain('\u2014')
    expect(FAVORITED_SETS).not.toContain('\u2014')
    expect(GLOBALS).not.toContain('\u2014')
  })

  it('shows a public heart count only when it is greater than zero', () => {
    const withCount = renderToStaticMarkup(
      createElement(SetCard, {
        set: { ...sampleSet, heartCount: 3 },
        href: '/lookbook/set-peach',
        sharePath: '/sets/set-peach',
      }),
    )
    expect(withCount).toContain('heart-count')
    expect(withCount).toContain('has-count')
    expect(withCount).toContain('>3<')
  })
})
