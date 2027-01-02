import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { resolveFfmpegBinary, runFfmpeg } from '../src/lib/ffmpeg-binary'
import {
  VERIFY_BASE_URL,
  fail,
  launchWebkit,
  newPhoneContext,
} from './verify-lib'

const ARTIFACT_DIR = process.env.VERIFY_MOTION_ARTIFACT_DIR || '/opt/cursor/artifacts/motion'
const WHITE_RATIO_LIMIT = 0.05
const FAB_MATCH_LIMIT = 0.88

async function stillPhotoIndex(page: import('@playwright/test').Page) {
  const index = await page.locator('.lookbook-grid article.card').evaluateAll((cards) =>
    cards.findIndex((card) => !card.querySelector('video')),
  )
  if (index < 0) fail('Lookbook needs a still photo card for the favorite pill check.')
  return index
}

async function heartBandShot(
  page: import('@playwright/test').Page,
  box: { x: number; y: number; width: number; height: number },
) {
  const shot = await viewportShot(page)
  const scale = await shotScale(shot)
  const meta = await sharp(shot).metadata()
  const clip = scaleClip(
    {
      left: box.x,
      top: Math.max(0, box.y - 20),
      width: box.width,
      height: Math.min(20, box.y),
    },
    scale,
    meta.width || 390,
    meta.height || 844,
  )
  return { clip, raw: await regionRaw(shot, clip) }
}

async function assertFavoriteRoseBloom(page: import('@playwright/test').Page, index: number) {
  const heart = page.locator('.lookbook-grid .heart-toggle').nth(index)
  const box = await heart.boundingBox()
  if (!box) fail('Heart pill bounding box missing.')
  const before = await heartBandShot(page, box)
  await tapPhoto(page, index)
  await page.waitForTimeout(40)
  await tapPhoto(page, index)
  await page.waitForTimeout(280)
  if ((await heart.getAttribute('aria-pressed')) !== 'true') fail('Double tap did not favorite the set.')
  if (!(await page.locator('.favorite-rose-bloom').count())) {
    fail('Favorite rose bloom did not appear above the heart pill.')
  }
  const during = await heartBandShot(page, box)
  const duringMatch = regionMatch(before.raw, during.raw)
  if (duringMatch >= 0.98) {
    fail(`Favorite rose bloom was not visible in the 20px band above the heart pill, match ${duringMatch.toFixed(3)}.`)
  }
  await page.waitForTimeout(1500)
  if (await page.locator('.favorite-rose-bloom').count()) {
    fail('Favorite rose bloom stayed above the heart pill after the animation.')
  }
  const after = await heartBandShot(page, box)
  const afterMatch = regionMatch(before.raw, after.raw)
  if (afterMatch < 0.98) {
    fail(`Pixels within 20px above the heart pill did not return to baseline after the bloom, match ${afterMatch.toFixed(3)}.`)
  }
}

async function tapPhoto(page: import('@playwright/test').Page, index = 0) {
  await page.locator('.lookbook-grid a.photo-open').nth(index).evaluate((node) => {
    const rect = (node as HTMLElement).getBoundingClientRect()
    node.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        view: window,
        detail: 1,
        button: 0,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      }),
    )
  })
}

type ChromeSample = {
  headerTop: number
  headerLeft: number
  headerOpacity: number
  fabTop: number | null
  fabLeft: number | null
  fabOpacity: number | null
  transitioning: boolean
}

type FrameStats = {
  whiteRatio: number
  fabMatch: number | null
  coverWhiteRatio: number | null
  coverMean: { red: number; green: number; blue: number } | null
}

async function readChrome(page: import('@playwright/test').Page): Promise<ChromeSample> {
  return page.evaluate(() => {
    const header = document.querySelector('.site-header')
    const fab = document.querySelector('.back-to-top')
    if (!(header instanceof HTMLElement)) {
      throw new Error('Header missing')
    }
    const headerBox = header.getBoundingClientRect()
    const fabVisible = fab instanceof HTMLElement && fab.classList.contains('is-visible')
    const fabBox = fabVisible && fab instanceof HTMLElement ? fab.getBoundingClientRect() : null
    return {
      headerTop: headerBox.top,
      headerLeft: headerBox.left,
      headerOpacity: Number(getComputedStyle(header).opacity),
      fabTop: fabBox ? fabBox.top : null,
      fabLeft: fabBox ? fabBox.left : null,
      fabOpacity: fabVisible && fab instanceof HTMLElement ? Number(getComputedStyle(fab).opacity) : null,
      transitioning:
        Boolean(document.documentElement.dataset.setSwipe),
    }
  })
}

async function viewportShot(page: import('@playwright/test').Page) {
  const buf = await page.screenshot({ animations: 'allow', type: 'png' })
  return sharp(buf).resize({ width: 390 }).png().toBuffer()
}

async function shotScale(buf: Buffer) {
  const meta = await sharp(buf).metadata()
  return (meta.width || 390) / 390
}

function scaleClip(
  clip: { left: number; top: number; width: number; height: number },
  scale: number,
  maxWidth: number,
  maxHeight: number,
) {
  const left = Math.max(0, Math.round(clip.left * scale))
  const top = Math.max(0, Math.round(clip.top * scale))
  const width = Math.max(1, Math.min(Math.round(clip.width * scale), maxWidth - left))
  const height = Math.max(1, Math.min(Math.round(clip.height * scale), maxHeight - top))
  return { left, top, width, height }
}

async function regionStats(buf: Buffer, clip?: { left: number; top: number; width: number; height: number }) {
  const image = clip ? sharp(buf).extract(clip) : sharp(buf)
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true })
  let white = 0
  let dark = 0
  let sum = 0
  let sumSq = 0
  const pixels = info.width * info.height
  for (let i = 0; i < data.length; i += info.channels) {
    const red = data[i] ?? 0
    const green = data[i + 1] ?? 0
    const blue = data[i + 2] ?? 0
    const y = (red + green + blue) / 3
    sum += y
    sumSq += y * y
    if (red > 245 && green > 245 && blue > 245) white += 1
    if (y < 18) dark += 1
  }
  const mean = pixels ? sum / pixels : 0
  const stdev = pixels ? Math.sqrt(Math.max(0, sumSq / pixels - mean * mean)) : 0
  let redSum = 0
  let greenSum = 0
  let blueSum = 0
  for (let i = 0; i < data.length; i += info.channels) {
    redSum += data[i] ?? 0
    greenSum += data[i + 1] ?? 0
    blueSum += data[i + 2] ?? 0
  }
  return {
    whiteRatio: pixels ? white / pixels : 0,
    darkRatio: pixels ? dark / pixels : 0,
    mean,
    stdev,
    red: pixels ? redSum / pixels : 0,
    green: pixels ? greenSum / pixels : 0,
    blue: pixels ? blueSum / pixels : 0,
  }
}

async function regionRaw(
  buf: Buffer,
  clip: { left: number; top: number; width: number; height: number },
) {
  return sharp(buf).extract(clip).raw().toBuffer({ resolveWithObject: true })
}

function regionMatch(
  baseline: { data: Buffer; info: { width: number; height: number; channels: number } },
  sample: { data: Buffer; info: { width: number; height: number; channels: number } },
) {
  const pixels = Math.min(baseline.info.width * baseline.info.height, sample.info.width * sample.info.height)
  if (!pixels) return 0
  let close = 0
  for (let i = 0; i < pixels; i += 1) {
    const bi = i * baseline.info.channels
    const si = i * sample.info.channels
    const delta =
      Math.abs((baseline.data[bi] ?? 0) - (sample.data[si] ?? 0)) +
      Math.abs((baseline.data[bi + 1] ?? 0) - (sample.data[si + 1] ?? 0)) +
      Math.abs((baseline.data[bi + 2] ?? 0) - (sample.data[si + 2] ?? 0))
    if (delta < 28) close += 1
  }
  return close / pixels
}

function fabClip(sample: ChromeSample) {
  if (sample.fabTop == null || sample.fabLeft == null) return null
  return {
    left: Math.max(0, Math.round(sample.fabLeft)),
    top: Math.max(0, Math.round(sample.fabTop)),
    width: 44,
    height: 44,
  }
}

function fabInnerClip(sample: ChromeSample) {
  const clip = fabClip(sample)
  if (!clip) return null
  return {
    left: clip.left + 10,
    top: clip.top + 10,
    width: 24,
    height: 24,
  }
}

async function coverClip(page: import('@playwright/test').Page) {
  const box = await page.locator('.lookbook-grid .card-media').first().boundingBox()
  if (!box || box.width < 8 || box.height < 8) return null
  return {
    left: Math.max(0, Math.round(box.x)),
    top: Math.max(0, Math.round(box.y)),
    width: Math.min(Math.round(box.width), 390 - Math.max(0, Math.round(box.x))),
    height: Math.min(Math.round(box.height), 500),
  }
}

async function analyzeFrame(
  page: import('@playwright/test').Page,
  buf: Buffer,
  fabBaseline: { data: Buffer; info: { width: number; height: number; channels: number } } | null,
  fabBox: ChromeSample,
): Promise<FrameStats> {
  const clip = fabInnerClip(fabBox)
  let fabMatch: number | null = null
  if (fabBaseline && clip) {
    try {
      const scale = await shotScale(buf)
      const meta = await sharp(buf).metadata()
      fabMatch = regionMatch(
        fabBaseline,
        await regionRaw(buf, scaleClip(clip, scale, meta.width || 390, meta.height || 844)),
      )
    } catch {
      fabMatch = 0
    }
  } else if (fabBaseline) {
    fabMatch = 0
  }
  const cover = await coverClip(page).catch(() => null)
  const scale = await shotScale(buf)
  const meta = await sharp(buf).metadata()
  const full = await regionStats(buf)
  let scaledCoverWhite: number | null = null
  let coverMean: FrameStats['coverMean'] = null
  if (cover && cover.width > 8 && cover.height > 8) {
    try {
      const scaled = scaleClip(cover, scale, meta.width || 390, meta.height || 844)
      const coverStats = await regionStats(buf, scaled)
      scaledCoverWhite = coverStats.whiteRatio
      coverMean = { red: coverStats.red, green: coverStats.green, blue: coverStats.blue }
      if (coverStats.darkRatio > 0.7 || (coverStats.stdev < 12 && (coverStats.mean < 30 || coverStats.mean > 230))) {
        scaledCoverWhite = Math.max(scaledCoverWhite, coverStats.darkRatio, coverStats.whiteRatio, 0.8)
      }
    } catch {
      scaledCoverWhite = null
    }
  }
  return {
    whiteRatio: full.whiteRatio,
    fabMatch,
    coverWhiteRatio: scaledCoverWhite,
    coverMean,
  }
}

async function clipMean(
  page: import('@playwright/test').Page,
  clip: { x: number; y: number; width: number; height: number },
) {
  if (page.isClosed()) return 0
  const buf = await page.screenshot({ clip, animations: 'allow' })
  const stats = await sharp(buf).stats()
  return stats.channels.slice(0, 3).reduce((sum, channel) => sum + channel.mean, 0) / 3
}

async function headerClipStats(page: import('@playwright/test').Page) {
  return clipMean(page, { x: 0, y: 0, width: 390, height: 72 })
}

async function assertChromePinned(
  page: import('@playwright/test').Page,
  label: string,
  action: () => Promise<void>,
) {
  const baseline = await readChrome(page)
  const baselineMean = await headerClipStats(page)
  const samples: ChromeSample[] = [baseline]
  const means: number[] = [baselineMean]
  let sampling = true
  const sampler = (async () => {
    while (sampling && !page.isClosed()) {
      try {
        const sample = await readChrome(page)
        samples.push(sample)
        means.push(await headerClipStats(page))
      } catch {
        break
      }
      await page.waitForTimeout(32)
    }
  })()
  try {
    await action()
    await page.waitForTimeout(420)
  } finally {
    sampling = false
    await sampler
  }
  for (const sample of samples) {
    if (Math.abs(sample.headerTop - baseline.headerTop) > 1 || Math.abs(sample.headerLeft - baseline.headerLeft) > 1) {
      fail(`${label} moved the header from ${baseline.headerTop},${baseline.headerLeft} to ${sample.headerTop},${sample.headerLeft}`)
    }
    if (sample.headerOpacity < 1) {
      fail(`${label} dropped header opacity to ${sample.headerOpacity}`)
    }
  }
  const transitionMeans = means.filter((_, index) => samples[index]?.transitioning)
  const minMean = Math.min(...(transitionMeans.length ? transitionMeans : means))
  if (minMean < baselineMean * 0.82) {
    fail(`${label} faded or hid the header snapshot, brightness ${minMean} vs ${baselineMean}`)
  }
}

async function sampleViewportFrames(
  page: import('@playwright/test').Page,
  label: string,
  fabWasVisible: boolean,
  action: () => Promise<void>,
  fabMode: 'during-transition' | 'after-lookbook',
  fabBaselineChrome?: ChromeSample,
  fabBaselineShot?: Buffer,
  coverBaseline?: { red: number; green: number; blue: number } | null,
  photoBaseline?: { data: Buffer; info: { width: number; height: number; channels: number } } | null,
  photoClip?: { left: number; top: number; width: number; height: number } | null,
) {
  const baselineChrome = fabBaselineChrome ?? (await readChrome(page))
  const baselineShot = fabBaselineShot ?? (await viewportShot(page))
  const baselineFabClip = fabWasVisible ? fabInnerClip(baselineChrome) : null
  const baselineScale = await shotScale(baselineShot)
  const baselineMeta = await sharp(baselineShot).metadata()
  const scaledFabClip = baselineFabClip
    ? scaleClip(baselineFabClip, baselineScale, baselineMeta.width || 390, baselineMeta.height || 844)
    : null
  const fabBaseline = scaledFabClip ? await regionRaw(baselineShot, scaledFabClip) : null
  const frames: Array<
    FrameStats & {
      transitioning: boolean
      lookbook: boolean
      skeleton: boolean
      scrollY: number
      lookbookShot: Buffer
      shotScale: number
      shotWidth: number
      shotHeight: number
    }
  > = []
  let index = 0
  let sampling = true
  const sampler = (async () => {
    while (sampling && !page.isClosed()) {
      try {
        const buf = await viewportShot(page)
        const chrome = await readChrome(page)
        const lookbook = await page.evaluate(() => window.location.pathname === '/lookbook')
        const skeleton = await page.evaluate(() => Boolean(document.querySelector('.route-pending-skeleton, .site-main.is-route-pending')))
        const scrollY = await page.evaluate(() => window.scrollY)
        const stats = await analyzeFrame(page, buf, fabBaseline, fabWasVisible ? baselineChrome : chrome)
        const shotMeta = await sharp(buf).metadata()
        frames.push({
          ...stats,
          transitioning: chrome.transitioning,
          lookbook,
          skeleton,
          scrollY,
          lookbookShot: buf,
          shotScale: await shotScale(buf),
          shotWidth: shotMeta.width || 390,
          shotHeight: shotMeta.height || 844,
        })
        index += 1
        writeFileSync(path.join(ARTIFACT_DIR, `${label}-frame-${String(index).padStart(2, '0')}.png`), buf)
      } catch {
        await page.waitForTimeout(16)
      }
    }
  })()
  try {
    await action()
    await page.waitForTimeout(900)
  } finally {
    sampling = false
    await sampler
  }
  if (frames.length < 2) fail(`${label} captured only ${frames.length} viewport frames.`)
  for (const [frameIndex, frame] of frames.entries()) {
    if (frame.whiteRatio > WHITE_RATIO_LIMIT) {
      fail(`${label} frame ${frameIndex + 1} was ${(frame.whiteRatio * 100).toFixed(1)}% uniform white`)
    }
    if (frame.skeleton) {
      fail(`${label} frame ${frameIndex + 1} showed a route skeleton during navigation`)
    }
    if (frame.coverWhiteRatio != null && frame.coverWhiteRatio > 0.45) {
      fail(`${label} frame ${frameIndex + 1} cover was blank or ${(frame.coverWhiteRatio * 100).toFixed(1)}% uniform`)
    }
    const requireFab =
      fabWasVisible &&
      ((fabMode === 'during-transition' && (frame.lookbook || (frame.transitioning && frame.scrollY > 400))) ||
        (fabMode === 'after-lookbook' && frame.lookbook))
    if (requireFab && (frame.fabMatch ?? 0) < FAB_MATCH_LIMIT) {
      fail(`${label} frame ${frameIndex + 1} lost the scroll-to-top button, match ${frame.fabMatch}`)
    }
    if (fabMode === 'after-lookbook' && frame.lookbook && fabWasVisible && frame.scrollY < 400) {
      fail(`${label} frame ${frameIndex + 1} showed the lookbook before scroll restore, scroll ${frame.scrollY}`)
    }
    if (fabMode === 'after-lookbook' && frame.lookbook && baselineShot) {
      const viewMatch = regionMatch(
        await regionRaw(baselineShot, {
          left: 0,
          top: 0,
          width: (await sharp(baselineShot).metadata()).width || 390,
          height: (await sharp(baselineShot).metadata()).height || 844,
        }),
        await regionRaw(frame.lookbookShot, {
          left: 0,
          top: 0,
          width: frame.shotWidth,
          height: frame.shotHeight,
        }),
      )
      if (viewMatch < 0.9) {
        fail(`${label} frame ${frameIndex + 1} did not restore the scrolled lookbook, match ${viewMatch.toFixed(3)} scroll ${frame.scrollY} pathLookbook ${frame.lookbook}`)
      }
    }
    if (fabMode === 'after-lookbook' && frame.lookbook && photoBaseline && photoClip && frame.lookbookShot) {
      const scale = frame.shotScale
      const scaled = scaleClip(photoClip, scale, frame.shotWidth, frame.shotHeight)
      const match = regionMatch(photoBaseline, await regionRaw(frame.lookbookShot, scaled))
      if (match < 0.84) {
        fail(`${label} frame ${frameIndex + 1} blurred or smeared a lookbook photo, match ${match.toFixed(3)}`)
      }
    }
  }
  return frames
}

async function phoneVideoContext(browser: import('@playwright/test').Browser, videoDir: string) {
  mkdirSync(videoDir, { recursive: true })
  return browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'dark',
    recordVideo: { dir: videoDir, size: { width: 390, height: 844 } },
  })
}

async function readShot(buf: Buffer) {
  const resized = await sharp(buf).resize(390, 844, { fit: 'fill' }).png().toBuffer()
  return {
    buf: resized,
    raw: await sharp(resized).raw().toBuffer({ resolveWithObject: true }),
  }
}

function fabCornerClip() {
  return { left: 330, top: 784, width: 52, height: 52 }
}

async function extractVideoFrames(videoPath: string, frameDir: string) {
  const workDir = path.join(tmpdir(), 'leiselrose-motion-frames')
  mkdirSync(workDir, { recursive: true })
  mkdirSync(frameDir, { recursive: true })
  const binary = await resolveFfmpegBinary()
  if (!binary) fail('ffmpeg could not extract motion frames: no ffmpeg binary')
  try {
    await runFfmpeg(
      binary,
      ['-y', '-i', videoPath, '-vf', 'fps=20', path.join(workDir, 'f-%03d.png')],
      { timeoutMs: 30000, timeoutMessage: 'ffmpeg motion frame extract timed out' },
    )
  } catch (error) {
    fail(`ffmpeg could not extract motion frames: ${error instanceof Error ? error.message : 'unknown error'}`)
  }
  return readdirSync(workDir)
    .filter((name) => name.endsWith('.png'))
    .sort()
    .map((name) => path.join(workDir, name))
}

async function assertPaintedFeature1Frames(
  framePaths: string[],
  baselines: {
    lookbookTop: Buffer
    lookbookScrolled: Buffer
    setPage: Buffer
  },
) {
  if (framePaths.length < 8) fail(`Feature 1 recording captured only ${framePaths.length} frames.`)
  const top = await readShot(baselines.lookbookTop)
  const scrolled = await readShot(baselines.lookbookScrolled)
  const setPage = await readShot(baselines.setPage)
  const scrolledFab = await regionRaw(scrolled.buf, fabCornerClip())
  let seenLookbook = false
  let seenSet = false
  let seenRestored = false
  for (const [index, framePath] of framePaths.entries()) {
    const frame = await readShot(await sharp(framePath).png().toBuffer())
    const full = await regionStats(frame.buf)
    const band = await regionStats(frame.buf, { left: 16, top: 80, width: 358, height: 340 })
    if (full.whiteRatio > WHITE_RATIO_LIMIT) {
      fail(`feature-1 video frame ${index + 1} was ${(full.whiteRatio * 100).toFixed(1)}% uniform white`)
    }
    if (band.whiteRatio > 0.2) {
      fail(`feature-1 video frame ${index + 1} cover went ${(band.whiteRatio * 100).toFixed(1)}% white`)
    }
    const topMatch = regionMatch(top.raw, frame.raw)
    const scrolledMatch = regionMatch(scrolled.raw, frame.raw)
    const setMatch = regionMatch(setPage.raw, frame.raw)
    if (setMatch > 0.86) {
      seenSet = true
      continue
    }
    if (scrolledMatch >= 0.9) {
      seenLookbook = true
      if (seenSet) seenRestored = true
      const fabMatch = regionMatch(scrolledFab, await regionRaw(frame.buf, fabCornerClip()))
      if (fabMatch < FAB_MATCH_LIMIT) {
        fail(`feature-1 video frame ${index + 1} lost the scroll-to-top button, match ${fabMatch.toFixed(3)}`)
      }
      continue
    }
    if (seenSet && topMatch > 0.82 && scrolledMatch < 0.9) {
      fail(`feature-1 video frame ${index + 1} returned the lookbook at the top before scroll restore`)
    }
    if (!seenSet && seenLookbook && topMatch < 0.82 && setMatch < 0.7 && scrolledMatch < 0.9) {
      fail(`feature-1 video frame ${index + 1} smeared or blanked the lookbook during open, match ${scrolledMatch.toFixed(3)}`)
    }
    if (seenSet && setMatch < 0.7 && scrolledMatch < 0.9 && topMatch < 0.82) {
      fail(`feature-1 video frame ${index + 1} smeared or blanked the lookbook during Back, match ${scrolledMatch.toFixed(3)}`)
    }
  }
  if (!seenSet) fail('Feature 1 recording never showed the set page.')
  if (!seenRestored) fail('Feature 1 recording never restored the scrolled lookbook.')
}

async function waitForLookbook(page: import('@playwright/test').Page) {
  await page.goto(`${VERIFY_BASE_URL}/lookbook`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Finished sets' }).waitFor()
  await page.locator('.lookbook-grid a.photo-open').first().waitFor()
  await page.waitForFunction(() => {
    const cards = [...document.querySelectorAll('.lookbook-grid article')].slice(0, 2)
    if (cards.length === 0) return false
    return cards.every((card) => {
      const media = card.querySelector('.set-media')
      if (!(media instanceof HTMLElement)) return false
      const images = [...media.querySelectorAll('img.card-photo, img.detail-photo')]
      const videos = [...media.querySelectorAll('video')]
      if (images.length === 0 && videos.length === 0) return false
      const imagesReady = images.every(
        (node) => node instanceof HTMLImageElement && node.complete && node.naturalWidth > 0,
      )
      const videosPresent = videos.every((node) => node instanceof HTMLVideoElement)
      return imagesReady && videosPresent
    })
  })
  await page.locator('.lookbook-grid .set-media').first().waitFor()
  await page.waitForTimeout(200)
}

async function swipe(page: import('@playwright/test').Page, fromX: number, toX: number, y: number) {
  await page.evaluate(
    ({ fromX: startX, toX: endX, y: clientY }) => {
      const target = document.elementFromPoint(startX, clientY) || document.body
      target.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: startX,
          clientY,
          pointerId: 1,
          pointerType: 'touch',
        }),
      )
      target.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          clientX: endX,
          clientY,
          pointerId: 1,
          pointerType: 'touch',
        }),
      )
      target.dispatchEvent(
        new PointerEvent('pointerup', {
          bubbles: true,
          cancelable: true,
          clientX: endX,
          clientY,
          pointerId: 1,
          pointerType: 'touch',
        }),
      )
    },
    { fromX, toX, y },
  )
}

async function main() {
  mkdirSync(ARTIFACT_DIR, { recursive: true })
  const browser = await launchWebkit()
  const videoDir = path.join(ARTIFACT_DIR, 'feature-1-video')
  let context = await phoneVideoContext(browser, videoDir)
  let page = await context.newPage()
  const started = Date.now()

  try {
    await waitForLookbook(page)
    const lookbookTopShot = await viewportShot(page)
    await page.evaluate(() => {
      const max = Math.max(
        0,
        Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight,
      )
      window.scrollTo(0, Math.min(max, 520))
    })
    await page.locator('.back-to-top.is-visible').waitFor({ timeout: 4000 })
    await page.waitForTimeout(260)
    const restoredFrom = await page.evaluate(() => window.scrollY)
    const card = page.locator('.lookbook-grid a.photo-open').first()
    const href = await card.getAttribute('href')
    if (!href) fail('Lookbook card href missing.')
    const fabWasVisible = (await readChrome(page)).fabTop != null
    if (!fabWasVisible) fail('Scroll-to-top button was not visible before opening the set.')
    const fabBaselineChrome = await readChrome(page)
    const fabBaselineShot = await viewportShot(page)
    await sampleViewportFrames(page, 'feature-1-forward', true, async () => {
      await tapPhoto(page)
      await page.waitForURL(/\/lookbook\/[^/?#]+/)
    }, 'during-transition', fabBaselineChrome, fabBaselineShot)
    await assertChromePinned(page, 'Set open', async () => {
      await page.waitForTimeout(40)
    })
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'feature-1-set-page-390.png') })
    const setPageShot = await viewportShot(page)
    await sampleViewportFrames(
      page,
      'feature-1-back',
      true,
      async () => {
        await page.goBack()
        await page.getByRole('heading', { name: 'Finished sets' }).waitFor()
      },
      'after-lookbook',
      fabBaselineChrome,
      fabBaselineShot,
    )
    await page.getByRole('searchbox', { name: 'Search sets' }).waitFor()
    await page.getByRole('button', { name: 'Filters' }).waitFor()
    await page.locator('.back-to-top.is-visible').waitFor({ timeout: 4000 })
    const backFab = await readChrome(page)
    if (backFab.fabTop == null || (backFab.fabOpacity ?? 0) < 1) {
      fail('Scroll-to-top button was missing after Back restored the scrolled lookbook.')
    }
    await page.waitForTimeout(200)
    const restored = await page.evaluate(() => window.scrollY)
    if (Math.abs(restored - restoredFrom) > 8) {
      fail(`Back restored scroll ${restored}, expected ${restoredFrom}`)
    }
    const recorded = page.video()
    await page.close()
    const videoPath = recorded ? await recorded.path() : ''
    await context.close()
    if (!videoPath) fail('Lookbook tap and Back did not record a video.')
    copyFileSync(videoPath, path.join(ARTIFACT_DIR, 'lookbook-tap-back.webm'))
    const paintedFrames = await extractVideoFrames(videoPath, path.join(ARTIFACT_DIR, 'feature-1-video-frames'))
    await assertPaintedFeature1Frames(paintedFrames, {
      lookbookTop: lookbookTopShot,
      lookbookScrolled: fabBaselineShot,
      setPage: setPageShot,
    })
    context = await phoneVideoContext(browser, path.join(ARTIFACT_DIR, 'swipe-video'))
    page = await context.newPage()

    await page.goto(`${VERIFY_BASE_URL}/lookbook?shape=Almond`, { waitUntil: 'domcontentloaded' })
    await page.locator('.lookbook-grid a.photo-open').first().waitFor()
    const almondHrefs = await page.locator('.lookbook-grid a.photo-open').evaluateAll((nodes) =>
      nodes.map((node) => (node as HTMLAnchorElement).getAttribute('href') || ''),
    )
    if (almondHrefs.length < 2) fail('Need two almond sets to prove filtered swipe order.')
    const first = almondHrefs[0]
    const second = almondHrefs[1]
    if (!first || !second) fail('Need two almond sets to prove filtered swipe order.')
    if (!first.includes('shape=Almond') || !second.includes('shape=Almond')) {
      fail(`Filtered card hrefs lost query: ${first} ${second}`)
    }
    await tapPhoto(page)
    await page.waitForTimeout(360)
    await page.waitForURL(new RegExp(first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    await assertChromePinned(page, 'Set swipe', async () => {
      await swipe(page, 300, 80, 420)
      await page.waitForURL(new RegExp(second.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    })
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'feature-2-swipe-neighbor-390.png') })
    const swipeRecorded = page.video()
    await page.close()
    const swipeVideoPath = swipeRecorded ? await swipeRecorded.path() : ''
    await context.close()
    if (!swipeVideoPath) fail('Set swipe did not record a video.')
    copyFileSync(swipeVideoPath, path.join(ARTIFACT_DIR, 'lookbook-swipe.webm'))

    context = await phoneVideoContext(browser, path.join(ARTIFACT_DIR, 'double-tap-video'))
    page = await context.newPage()
    await waitForLookbook(page)
    const favoriteIndex = await stillPhotoIndex(page)
    const heart = page.locator('.lookbook-grid .heart-toggle').nth(favoriteIndex)
    await heart.scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    const before = await heart.getAttribute('aria-pressed')
    if (before === 'true') {
      await heart.click()
      await page.waitForTimeout(300)
    }
    await assertFavoriteRoseBloom(page, favoriteIndex)
    if (!page.url().includes('/lookbook') || /\/lookbook\/[^/?#]+/.test(new URL(page.url()).pathname)) {
      fail(`Double tap navigated to ${page.url()}`)
    }
    const afterDouble = await heart.getAttribute('aria-pressed')
    if (afterDouble !== 'true') fail('Double tap did not favorite the set.')
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'feature-3-double-tap-favorite-390.png') })
    await page.waitForTimeout(700)
    await heart.click()
    await page.waitForTimeout(300)
    const favoriteRecorded = page.video()
    await page.close()
    const favoriteVideoPath = favoriteRecorded ? await favoriteRecorded.path() : ''
    await context.close()
    if (!favoriteVideoPath) fail('Double tap favorite did not record a video.')
    copyFileSync(favoriteVideoPath, path.join(ARTIFACT_DIR, 'lookbook-double-tap.webm'))

    context = await newPhoneContext(browser)
    page = await context.newPage()
    await waitForLookbook(page)
    const singleHeart = page.locator('.lookbook-grid .heart-toggle').nth(1)
    const singleBefore = await singleHeart.getAttribute('aria-pressed')
    await tapPhoto(page, 1)
    await page.waitForTimeout(360)
    await page.waitForURL(/\/lookbook\/[^/?#]+/)
    await page.goBack()
    await page.getByRole('heading', { name: 'Finished sets' }).waitFor()
    const singleAfter = await page.locator('.lookbook-grid .heart-toggle').nth(1).getAttribute('aria-pressed')
    if (singleAfter !== singleBefore) fail('Single tap changed the favorite state.')

    await waitForLookbook(page)
    await assertChromePinned(page, 'Tab shift', async () => {
      await page.getByRole('banner').getByRole('link', { name: 'Leisel Rose home' }).click()
      await page.waitForURL((url) => url.pathname === '/')
    })

    if (Date.now() - started > 110_000) fail('Motion verify exceeded the two minute budget.')
    console.log('verify:motion passed')
  } finally {
    await context.close()
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
