import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { StudioSetRow } from '../../src/components/StudioSetRow'

const ROOT = path.resolve(__dirname, '../..')
const ROW = readFileSync(path.join(ROOT, 'src/components/StudioSetRow.tsx'), 'utf8')
const CSS = readFileSync(path.join(ROOT, 'src/components/StudioSetUx.module.css'), 'utf8')
const BROWSER = readFileSync(path.join(ROOT, 'src/components/StudioSetsBrowser.tsx'), 'utf8')
const STUDIO_HOME = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/page.tsx'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const CARD_EDIT = readFileSync(path.join(ROOT, 'src/components/CardEditLink.tsx'), 'utf8')

function renderRow() {
  return renderToStaticMarkup(
    createElement(
      StudioSetRow,
      {
        id: 12,
        title: 'Peach Glass Almonds',
        photo: {
          url: '/media/peach.jpg',
          alt: 'Peach glass almond set',
          thumbUrl: '/media/peach-thumb.jpg',
        },
        sharePath: '/sets/12',
        priceCents: 6500,
        tipCents: 1000,
        tags: ['pastel'],
        headingLevel: 2,
        children: createElement('p', { className: 'meta' }, 'Ava · Dec 20, 2026'),
      },
    ),
  )
}

function nestedInteractive(html: string) {
  const anchors = [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)]
  const buttons = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/gi)]
  return (
    anchors.some((match) => /<(a|button)\b/i.test(match[0].replace(/^<a\b[^>]*>/i, ''))) ||
    buttons.some((match) => /<(a|button)\b/i.test(match[0].replace(/^<button\b[^>]*>/i, '')))
  )
}

async function launchBrowser(): Promise<Browser> {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/local/bin/google-chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter((value): value is string => Boolean(value))

  for (const executablePath of candidates) {
    try {
      return await chromium.launch({
        executablePath,
        args: ['--no-sandbox', '--disable-gpu'],
      })
    } catch {
      // Try the next installed browser before falling back to Playwright Chromium.
    }
  }

  return await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] })
}

function fixtureHtml() {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      :root { --tap: 44px; --peach: #f4b2a1; --ease: ease; --muted: #ccc; --ivory: #fff; --line: rgba(244, 178, 161, 0.18); --bg-elev: #141418; --radius: 22px; --shadow: none; }
      ${GLOBALS}
      ${CSS.replace(/:global\(([^)]+)\)/g, '$1')}
      body { margin: 0; background: #0b0a0c; color: #fff; }
      .setRow, .media, .copy, .actions, .cardLink, .share, .editCue, .interactive { }
      article.set-row { width: 358px; }
    </style>
  </head>
  <body>
    <article class="panel set-row setRow">
      <div class="card-media set-row-media media">
        <span class="set-media is-compact">
          <img class="set-row-thumb" alt="Peach glass almond set" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" />
        </span>
      </div>
      <div class="copy">
        <h2><a class="cardLink" href="/studio/sets/12">Peach Glass Almonds</a></h2>
        <p class="meta">Ava · Dec 20, 2026</p>
        <p class="meta">Almond · Medium · Gel-X</p>
      </div>
      <div class="actions interactive">
        <button class="share" type="button" aria-label="Share set">Share</button>
        <a class="editCue" href="/studio/sets/12">Edit</a>
      </div>
    </article>
  </body>
</html>`
}

describe('Studio set card stretched link', () => {
  it('puts the primary set link on the title and keeps Share and Edit outside it', () => {
    const html = renderRow()

    expect(html).toContain('href="/studio/sets/12"')
    expect(html).toContain('Peach Glass Almonds')
    expect(html).toMatch(/<h2[^>]*>\s*<a[^>]*href="\/studio\/sets\/12"[^>]*>Peach Glass Almonds<\/a>/)
    expect(html).toContain('aria-label="Share set"')
    expect(html).toMatch(/<a[^>]*href="\/studio\/sets\/12"[^>]*>Edit/)
    expect(nestedInteractive(html)).toBe(false)
    expect(html).not.toContain('\u2014')
    expect(ROW).not.toContain('\u2014')
    expect(CSS).not.toContain('\u2014')
  })

  it('uses a stretched title link and elevates only the card action controls', () => {
    expect(ROW).toContain('className={styles.cardLink}')
    expect(ROW).toContain('href={href}')
    expect(ROW).not.toContain('styles.hit')
    expect(CSS).toMatch(/\.cardLink::after \{[\s\S]*?content: '';/)
    expect(CSS).toMatch(/\.cardLink::after \{[\s\S]*?position: absolute;/)
    expect(CSS).toMatch(/\.cardLink::after \{[\s\S]*?inset: 0;/)
    expect(CSS).toMatch(/\.cardLink::after \{[\s\S]*?z-index: 1;/)
    expect(CSS).toMatch(/\.setRow \{[\s\S]*?position: relative;/)
    expect(CSS).toMatch(/\.share,\s*\.editCue \{[\s\S]*?z-index: 2;/)
    expect(CSS).toMatch(/\.share,\s*\.editCue \{[\s\S]*?pointer-events: auto;/)
    expect(CSS).toContain('.setRow:has(.cardLink:focus-visible)')
    expect(BROWSER).toContain('headingLevel={2}')
    expect(BROWSER).not.toContain('<h2>{set.title}</h2>')
    expect(STUDIO_HOME).toContain('headingLevel={3}')
    expect(STUDIO_HOME).not.toContain('<h3>{set.title}</h3>')
  })

  it('keeps lookbook Edit above the photo link and skips the card press transform', () => {
    expect(GLOBALS).toMatch(/\.card-photo-actions \{[\s\S]*?z-index: 3;/)
    expect(GLOBALS).toMatch(/\.card \.photo-open \{[\s\S]*?z-index: 0;/)
    expect(GLOBALS).toContain('.card:has(.card-edit:active)')
    expect(CARD_EDIT).toContain('href={href}')
    expect(CARD_EDIT).toContain('aria-label="Edit set"')
    expect(CARD_EDIT).not.toContain('onPointerDown')
    expect(CARD_EDIT).not.toContain('\u2014')
  })
})

describe('Studio set card hit targets at 390x844', () => {
  let browser: Browser

  beforeAll(async () => {
    browser = await launchBrowser()
  }, 60000)

  afterAll(async () => {
    await browser?.close()
  })

  it('sends thumbnail, title, metadata, and empty card taps to the set link', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    await page.setContent(fixtureHtml(), { waitUntil: 'load' })

    const hits = await page.evaluate(() => {
      const card = document.querySelector('article') as HTMLElement
      const thumb = document.querySelector('.set-row-thumb') as HTMLElement
      const title = document.querySelector('.cardLink') as HTMLElement
      const meta = document.querySelector('.copy .meta') as HTMLElement
      const share = document.querySelector('.share') as HTMLElement
      const edit = document.querySelector('.editCue') as HTMLElement
      const actions = document.querySelector('.actions') as HTMLElement

      function targetAt(node: HTMLElement) {
        const box = node.getBoundingClientRect()
        const el = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
        const link = el?.closest('a')
        const button = el?.closest('button')
        return {
          tag: el?.tagName ?? null,
          href: link?.getAttribute('href') ?? null,
          className: (el as HTMLElement | null)?.className ?? null,
          buttonLabel: button?.getAttribute('aria-label') ?? button?.textContent ?? null,
        }
      }

      const cardBox = card.getBoundingClientRect()
      const empty = document.elementFromPoint(cardBox.right - 18, cardBox.top + 18)
      const actionsBox = actions.getBoundingClientRect()
      const emptyActions = document.elementFromPoint(
        actionsBox.left + actionsBox.width / 2,
        actionsBox.top + actionsBox.height / 2,
      )

      return {
        thumb: targetAt(thumb),
        title: targetAt(title),
        meta: targetAt(meta),
        share: targetAt(share),
        edit: targetAt(edit),
        empty: {
          href: empty?.closest('a')?.getAttribute('href') ?? null,
        },
        emptyActions: {
          href: emptyActions?.closest('a')?.getAttribute('href') ?? null,
          button: emptyActions?.closest('button')?.getAttribute('aria-label') ?? null,
        },
      }
    })

    expect(hits.thumb.href).toBe('/studio/sets/12')
    expect(hits.title.href).toBe('/studio/sets/12')
    expect(hits.meta.href).toBe('/studio/sets/12')
    expect(hits.empty.href).toBe('/studio/sets/12')
    expect(hits.emptyActions.href).toBe('/studio/sets/12')
    expect(hits.emptyActions.button).toBeNull()
    expect(hits.share.buttonLabel).toBe('Share set')
    expect(hits.share.href).toBeNull()
    expect(hits.edit.href).toBe('/studio/sets/12')
    expect(hits.edit.className).toContain('editCue')

    await page.close()
  })
})
