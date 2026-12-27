import { expect, test } from '@playwright/test'

const routes = ['/', '/lookbook', '/login']

for (const route of routes) {
  test(`no horizontal overflow and 44px taps on ${route}`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'networkidle' })
    const overflow = await page.evaluate(() => {
      const doc = document.documentElement
      return Math.max(doc.scrollWidth, document.body.scrollWidth) - window.innerWidth
    })
    expect(overflow).toBeLessThanOrEqual(0)

    const smallTargets = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('a, button, input, select, textarea')]
      return nodes
        .filter((node) => {
          const style = window.getComputedStyle(node)
          if (style.display === 'none' || style.visibility === 'hidden') return false
          if (node.classList.contains('skip-link') && document.activeElement !== node) return false
          const rect = node.getBoundingClientRect()
          if (rect.width === 0 || rect.height === 0) return false
          return rect.height < 44 || rect.width < 44
        })
        .map((node) => `${node.tagName}:${(node.textContent || '').trim().slice(0, 24)}`)
    })
    expect(smallTargets).toEqual([])
  })
}
