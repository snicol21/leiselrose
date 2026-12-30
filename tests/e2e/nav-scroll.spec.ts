import { test } from '@playwright/test'
import { launchWebkit } from '../../scripts/verify-lib'
import { runNavScrollCheck } from '../../scripts/nav-scroll-check'

test.describe('nav scroll intent', () => {
  test('lands explicit nav items at the top and restores back offsets', async ({}, testInfo) => {
    test.skip(true, 'The whole-site nav crawl runs once through pnpm verify:nav-scroll.')
    test.skip(testInfo.project.name !== 'iphone', 'Nav scroll check runs once at phone width.')
    test.setTimeout(180_000)
    const browser = await launchWebkit()
    try {
      const counts = await runNavScrollCheck(browser)
      if (counts.links < 1) throw new Error('Nav scroll check covered no nav items.')
    } finally {
      await browser.close()
    }
  })
})
