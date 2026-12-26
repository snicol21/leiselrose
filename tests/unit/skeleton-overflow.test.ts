import { chromium, type Browser } from '@playwright/test'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  DetailRouteSkeleton,
  HomePageSkeleton,
  LoginPageSkeleton,
  LookbookBrowserSkeleton,
  LookbookPageSkeleton,
  MyNailsPageSkeleton,
  ReceiptRouteSkeleton,
  StudioActivityPageSkeleton,
  StudioAdminsPageSkeleton,
  StudioAppointmentsPageSkeleton,
  StudioClientHistorySkeleton,
  StudioClientsPageSkeleton,
  StudioHomeSkeleton,
  StudioSetEditorSkeleton,
  StudioSetsPageSkeleton,
  StudioSmsPageSkeleton,
} from '../../src/components/RouteSkeletons'
import { Skeleton, SkeletonScreen } from '../../src/components/Skeleton'

const ROOT = path.resolve(__dirname, '../..')
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
] as const

type SkeletonCase = {
  name: string
  studio?: boolean
  element: ReactElement
}

const CASES: SkeletonCase[] = [
  { name: 'HomePageSkeleton', element: createElement(HomePageSkeleton) },
  { name: 'LookbookPageSkeleton', element: createElement(LookbookPageSkeleton) },
  { name: 'LookbookBrowserSkeleton', element: createElement(LookbookBrowserSkeleton) },
  { name: 'DetailRouteSkeleton', element: createElement(DetailRouteSkeleton) },
  { name: 'ReceiptRouteSkeleton', element: createElement(ReceiptRouteSkeleton) },
  { name: 'MyNailsPageSkeleton', element: createElement(MyNailsPageSkeleton) },
  { name: 'LoginPageSkeleton', element: createElement(LoginPageSkeleton) },
  { name: 'StudioHomeSkeleton', studio: true, element: createElement(StudioHomeSkeleton) },
  { name: 'StudioSetsPageSkeleton', studio: true, element: createElement(StudioSetsPageSkeleton) },
  { name: 'StudioSetEditorSkeleton', studio: true, element: createElement(StudioSetEditorSkeleton) },
  { name: 'StudioClientsPageSkeleton', studio: true, element: createElement(StudioClientsPageSkeleton) },
  { name: 'StudioClientHistorySkeleton', studio: true, element: createElement(StudioClientHistorySkeleton) },
  { name: 'StudioActivityPageSkeleton', studio: true, element: createElement(StudioActivityPageSkeleton) },
  {
    name: 'StudioAppointmentsPageSkeleton',
    studio: true,
    element: createElement(StudioAppointmentsPageSkeleton),
  },
  { name: 'StudioAdminsPageSkeleton', studio: true, element: createElement(StudioAdminsPageSkeleton) },
  { name: 'StudioSmsPageSkeleton', studio: true, element: createElement(StudioSmsPageSkeleton) },
  {
    name: 'GenericPageSkeleton',
    element: createElement(
      SkeletonScreen,
      { label: 'Loading page' } as Parameters<typeof SkeletonScreen>[0],
      createElement(Skeleton, { className: 'skeleton-title' }),
      createElement(Skeleton, { className: 'skeleton-line' }),
      createElement(Skeleton, { className: 'skeleton-line skeleton-line-sm' }),
    ),
  },
  {
    name: 'NavigationSkeletonHome',
    element: createElement(HomePageSkeleton),
  },
]

function pageHtml(markup: string, studio: boolean) {
  const css = [
    readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8'),
    readFileSync(path.join(ROOT, 'src/app/(frontend)/studio-track-c.css'), 'utf8'),
    readFileSync(path.join(ROOT, 'src/components/back-breadcrumb.css'), 'utf8'),
  ].join('\n')
  const inner = studio
    ? `<div class="studio-shell"><p class="kicker studio-kicker">Studio admin</p><div class="route-pending-skeleton">${markup}</div></div>`
    : `<div class="route-pending-skeleton">${markup}</div>`
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>${css}</style>
  </head>
  <body>
    <div class="site-shell">
      <div class="site-scroll">
        <main class="site-main wrap">${inner}</main>
      </div>
    </div>
  </body>
</html>`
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

describe('route skeleton mobile overflow', () => {
  let browser: Browser

  beforeAll(async () => {
    browser = await launchBrowser()
  }, 60000)

  afterAll(async () => {
    await browser?.close()
  })

  it('keeps every route skeleton inside 390px and 320px viewports', async () => {
    const failures: string[] = []

    for (const viewport of VIEWPORTS) {
      const page = await browser.newPage({ viewport })
      for (const skeleton of CASES) {
        const markup = renderToStaticMarkup(skeleton.element)
        await page.setContent(pageHtml(markup, Boolean(skeleton.studio)), { waitUntil: 'load' })
        const report = await page.evaluate(() => {
          const viewportWidth = window.innerWidth
          const doc = document.documentElement
          const scrollWidth = Math.max(doc.scrollWidth, document.body.scrollWidth)
          const overflowing: string[] = []

          const insideBoundedScroller = (el: Element) => {
            const scroller = el.closest('.pick-strip, .history-thumbs, .client-set-thumbs')
            if (!scroller || scroller === el) return false
            const rect = scroller.getBoundingClientRect()
            return rect.right <= viewportWidth + 1 && rect.left >= -1
          }

          const nodes = document.querySelectorAll('main *')
          for (const node of nodes) {
            const rect = node.getBoundingClientRect()
            if (rect.width === 0 && rect.height === 0) continue
            if (insideBoundedScroller(node)) continue
            if (rect.right > viewportWidth + 1 || rect.left < -1) {
              overflowing.push(
                `${(node as HTMLElement).className || node.tagName} right=${Math.round(rect.right)} left=${Math.round(rect.left)}`,
              )
            }
          }

          const strip = document.querySelector('.pick-strip')
          const stripBox = strip
            ? {
                clientWidth: (strip as HTMLElement).clientWidth,
                scrollWidth: (strip as HTMLElement).scrollWidth,
                right: Math.round(strip.getBoundingClientRect().right),
              }
            : null

          return { viewportWidth, scrollWidth, overflowing, stripBox }
        })

        if (report.scrollWidth > report.viewportWidth) {
          failures.push(
            `${skeleton.name} @ ${viewport.width}x${viewport.height}: scrollWidth ${report.scrollWidth} > innerWidth ${report.viewportWidth}`,
          )
        }
        if (report.overflowing.length) {
          failures.push(
            `${skeleton.name} @ ${viewport.width}x${viewport.height}: ${report.overflowing.slice(0, 8).join('; ')}`,
          )
        }
        if (skeleton.name.includes('Home') && report.stripBox) {
          if (report.stripBox.right > report.viewportWidth + 1) {
            failures.push(
              `${skeleton.name} @ ${viewport.width}x${viewport.height}: pick-strip right=${report.stripBox.right}`,
            )
          }
          if (report.stripBox.scrollWidth <= report.stripBox.clientWidth) {
            failures.push(
              `${skeleton.name} @ ${viewport.width}x${viewport.height}: pick-strip is not horizontally scrollable`,
            )
          }
        }
      }
      await page.close()
    }

    expect(failures).toEqual([])
  }, 120000)
})
