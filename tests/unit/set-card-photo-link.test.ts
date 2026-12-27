import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SetCard } from '../../src/components/SetCard'
import type { PublicLookbookSet } from '../../src/lib/privacy'

const ROOT = path.resolve(__dirname, '../..')
const SET_CARD = readFileSync(path.join(ROOT, 'src/components/SetCard.tsx'), 'utf8')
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
    expect(html).toContain('class="card-heart-row"')
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain('aria-label="Heart Peach Glass Almonds"')
    expect(html).not.toContain('heart-count')

    const cardLink = html.match(/<a[^>]*class="card-link"[^>]*>[\s\S]*?<\/a>/)
    expect(cardLink?.[0]).toBeTruthy()
    expect(cardLink?.[0]).not.toContain('heart-toggle')
    expect(cardLink?.[0]).not.toContain('card-heart-row')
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

  it('pins the heart button to the bottom-right of the card body', () => {
    expect(SET_CARD).toContain('className="card-heart-row"')
    expect(GLOBALS).toMatch(/\.card \{[\s\S]*?display: flex;[\s\S]*?flex-direction: column;/)
    expect(GLOBALS).toMatch(/\.card-body \{[\s\S]*?display: flex;[\s\S]*?flex-direction: column;[\s\S]*?flex: 1;/)
    expect(GLOBALS).toMatch(/\.card-heart-row \{[\s\S]*?justify-content: flex-end;[\s\S]*?margin-top: auto;/)
    expect(GLOBALS).toContain('.favorited-set-card .card-heart-row')
    expect(GLOBALS).not.toContain('\u2014')
  })
})
