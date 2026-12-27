import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium, type Browser, type Page } from '@playwright/test'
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
      },
      createElement('p', { className: 'meta' }, 'Ava · Dec 20, 2026'),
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
      .setRow, .media, .copy, .actions, .cardLink, .share, .editCue, .interactive, .actionsHit { }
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
        <a class="actionsHit" href="/studio/sets/12" tabindex="-1" aria-hidden="true"></a>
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
    expect(html).toMatch(/<a[^>]*class="[^"]*actionsHit[^"]*"[^>]*href="\/studio\/sets\/12"/)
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
    expect(ROW).toContain('className={styles.actionsHit}')
    expect(CSS).toMatch(/\.share,\s*\.editCue,\s*\.actionsHit \{[\s\S]*?z-index: 2;/)
    expect(CSS).toMatch(/\.share,\s*\.editCue,\s*\.actionsHit \{[\s\S]*?pointer-events: auto;/)
    expect(CSS).toMatch(/\.actionsHit \{[\s\S]*?flex: 1 1 auto;/)
    expect(CSS).toMatch(/\.actionsHit \{[\s\S]*?align-self: stretch;/)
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
      const actionsHit = document.querySelector('.actionsHit') as HTMLElement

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
      const shareBox = share.getBoundingClientRect()
      const editBox = edit.getBoundingClientRect()
      const actionsBox = actions.getBoundingClientRect()
      const gapX = (shareBox.right + editBox.left) / 2
      const gapY = actionsBox.top + actionsBox.height / 2
      const emptyActions = document.elementFromPoint(gapX, gapY)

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
          className: (emptyActions as HTMLElement | null)?.className ?? null,
        },
        actionsHit: targetAt(actionsHit),
      }
    })

    expect(hits.thumb.href).toBe('/studio/sets/12')
    expect(hits.title.href).toBe('/studio/sets/12')
    expect(hits.meta.href).toBe('/studio/sets/12')
    expect(hits.empty.href).toBe('/studio/sets/12')
    expect(hits.emptyActions.href).toBe('/studio/sets/12')
    expect(hits.emptyActions.button).toBeNull()
    expect(hits.emptyActions.className).toContain('actionsHit')
    expect(hits.actionsHit.href).toBe('/studio/sets/12')
    expect(hits.share.buttonLabel).toBe('Share set')
    expect(hits.share.href).toBeNull()
    expect(hits.edit.href).toBe('/studio/sets/12')
    expect(hits.edit.className).toContain('editCue')

    await page.close()
  })
})

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'leisel@example.com'
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || ''

async function appReachable(url: string) {
  try {
    const response = await fetch(url, { redirect: 'manual' })
    return response.status > 0
  } catch {
    return false
  }
}

async function waitForApp(url: string, timeoutMs = 90000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (await appReachable(url)) return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`Next.js app did not become ready at ${url}`)
}

async function loginAsAdmin(page: Page) {
  const response = await page.request.post(`${APP_URL}/api/auth/login`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  })
  expect(response.ok()).toBe(true)
}

async function openStudioCards(page: Page, pathName: string) {
  await page.goto(`${APP_URL}${pathName}`, { waitUntil: 'domcontentloaded' })
  const card = page.locator('article.set-row').first()
  await card.waitFor({ state: 'visible' })
  await card.scrollIntoViewIfNeeded()
  return card
}

async function gapMidpoint(card: ReturnType<Page['locator']>) {
  const share = await card.locator('button[aria-label="Share set"]').boundingBox()
  const edit = await card.locator('a', { hasText: 'Edit' }).boundingBox()
  if (!share || !edit) throw new Error('Share or Edit control is missing from the set card')
  return {
    x: (share.x + share.width + edit.x) / 2,
    y: share.y + share.height / 2,
  }
}

describe.skipIf(!ADMIN_PASSWORD)('Studio set card live app hit targets at 390x844', () => {
  let browser: Browser
  let server: ChildProcess | null = null

  beforeAll(async () => {
    if (!(await appReachable(`${APP_URL}/login`))) {
      const startCmd = existsSync(path.join(ROOT, '.next')) ? 'start' : 'dev'
      server = spawn('pnpm', [startCmd], {
        cwd: ROOT,
        env: process.env,
        stdio: 'ignore',
      })
      await waitForApp(`${APP_URL}/login`)
    }
    browser = await launchBrowser()
  }, 120000)

  afterAll(async () => {
    await browser?.close()
    if (server?.pid) {
      server.kill('SIGTERM')
    }
  })

  it.each(['/studio/sets', '/studio'] as const)(
    'opens the editor from the Share to Edit gap on %s and keeps Share on the list',
    async (pathName) => {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
      await loginAsAdmin(page)

      const card = await openStudioCards(page, pathName)
      const live = await page.evaluate(() => {
        const row = document.querySelector('article.set-row') as HTMLElement
        const actions = row.querySelector('[class*="actions"]') as HTMLElement
        const hit = row.querySelector('[class*="actionsHit"]') as HTMLElement
        const share = row.querySelector('button[aria-label="Share set"]') as HTMLElement
        const edit = [...row.querySelectorAll('a')].find((node) => /Edit/.test(node.textContent || '')) as HTMLElement
        const shareBox = share.getBoundingClientRect()
        const editBox = edit.getBoundingClientRect()
        const gap = document.elementFromPoint((shareBox.right + editBox.left) / 2, (shareBox.top + shareBox.bottom) / 2)
        const actionsStyle = getComputedStyle(actions)
        const hitStyle = getComputedStyle(hit)
        return {
          hashedModuleCss: [...row.classList].some((name) => name.includes('setRow')),
          actionsPointerEvents: actionsStyle.pointerEvents,
          actionsZIndex: actionsStyle.zIndex,
          hitPointerEvents: hitStyle.pointerEvents,
          hitHref: hit.getAttribute('href'),
          gapClass: (gap as HTMLElement | null)?.className ?? null,
          gapHref: gap?.closest('a')?.getAttribute('href') ?? null,
        }
      })

      expect(live.hashedModuleCss).toBe(true)
      expect(live.actionsPointerEvents).toBe('none')
      expect(live.actionsZIndex).toBe('2')
      expect(live.hitHref).toMatch(/^\/studio\/sets\/\d+$/)
      expect(live.hitPointerEvents).toBe('auto')
      expect(live.gapHref).toBe(live.hitHref)
      expect(String(live.gapClass)).toContain('actionsHit')
      expect(GLOBALS).toContain('.set-row')
      expect(CSS).toContain('.actionsHit')

      const point = await gapMidpoint(card)
      const clickHit = await page.evaluate(({ x, y }) => {
        const gap = document.elementFromPoint(x, y)
        return gap?.closest('a')?.getAttribute('href') ?? null
      }, point)
      expect(clickHit).toBe(live.hitHref)
      await page.mouse.click(point.x, point.y)
      await page.waitForURL(/\/studio\/sets\/\d+$/, { timeout: 15000 })
      expect(page.url()).toContain(live.hitHref)

      const shareCard = await openStudioCards(page, pathName)
      await shareCard.locator('button[aria-label="Share set"]').click()
      await page.locator('[role="dialog"]').waitFor({ state: 'visible' })
      expect(page.url()).toContain(pathName)
      expect(page.url()).not.toMatch(/\/studio\/sets\/\d+$/)

      await page.close()
    },
  )
})
