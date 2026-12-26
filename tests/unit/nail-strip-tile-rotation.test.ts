import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { STRIP_BACKGROUND, STRIP_LAYOUT_DEFAULTS } from '../../src/lib/nail-strip'
import { renderDetailStripTile } from '../../src/lib/nail-strip-server'
import {
  detailStripPreviewDrawTransform,
  detailStripPreviewSourcePoint,
  detailStripPreviewSourceWindow,
  detailStripTileCropPixels,
  panDetailStripTile,
  zoomDetailStripTile,
  type DetailStripTile,
} from '../../src/lib/nail-strip-tiles'

const TILE_BG = { r: 0x0b, g: 0x0a, b: 0x0c }
const BRIGHT = { r: 220, g: 180, b: 160 }

function tile(partial: Partial<DetailStripTile> = {}): DetailStripTile {
  return {
    photoIndex: 0,
    photoId: 4,
    cx: 0.5,
    cy: 0.5,
    cropSize: 0.28,
    zoom: 1,
    rotation: 0,
    ...partial,
  }
}

async function brightPhoto(width: number, height: number): Promise<Buffer> {
  const raw = Buffer.alloc(width * height * 3)
  for (let i = 0; i < width * height; i += 1) {
    raw[i * 3] = BRIGHT.r
    raw[i * 3 + 1] = BRIGHT.g
    raw[i * 3 + 2] = BRIGHT.b
  }
  return sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
}

function isTileBackground(r: number, g: number, b: number, a: number): boolean {
  if (a < 16) return false
  return Math.abs(r - TILE_BG.r) <= 8 && Math.abs(g - TILE_BG.g) <= 8 && Math.abs(b - TILE_BG.b) <= 8
}

async function opaqueDarkPixels(png: Buffer): Promise<Array<{ x: number; y: number; r: number; g: number; b: number }>> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const dark: Array<{ x: number; y: number; r: number; g: number; b: number }> = []
  const inset = STRIP_LAYOUT_DEFAULTS.tileRadius + 4
  for (let y = inset; y < info.height - inset; y += 1) {
    for (let x = inset; x < info.width - inset; x += 1) {
      const i = (y * info.width + x) * 4
      const r = data[i] ?? 0
      const g = data[i + 1] ?? 0
      const b = data[i + 2] ?? 0
      const a = data[i + 3] ?? 0
      if (isTileBackground(r, g, b, a)) dark.push({ x, y, r, g, b })
    }
  }
  return dark
}

describe('detail strip preview draw transform', () => {
  const imageWidth = 1000
  const imageHeight = 1200
  const canvasWidth = 240
  const canvasHeight = 304

  it('maps the crop rectangle onto the tile at rotation 0', () => {
    const spec = tile()
    const transform = detailStripPreviewDrawTransform(spec, imageWidth, imageHeight, canvasWidth, canvasHeight)
    const crop = detailStripTileCropPixels(spec, imageWidth, imageHeight, canvasWidth, canvasHeight)
    expect(transform.cropW).toBeCloseTo(crop.cropW)
    expect(transform.cropH).toBeCloseTo(crop.cropH)
    expect(transform.scaleX).toBeCloseTo(canvasWidth / crop.cropW)
    expect(transform.scaleY).toBeCloseTo(canvasHeight / crop.cropH)

    const center = detailStripPreviewSourcePoint(transform, canvasWidth / 2, canvasHeight / 2, canvasWidth, canvasHeight)
    expect(center.x).toBeCloseTo(spec.cx * imageWidth)
    expect(center.y).toBeCloseTo(spec.cy * imageHeight)

    const topLeft = detailStripPreviewSourcePoint(transform, 0, 0, canvasWidth, canvasHeight)
    expect(topLeft.x).toBeCloseTo(spec.cx * imageWidth - crop.cropW / 2)
    expect(topLeft.y).toBeCloseTo(spec.cy * imageHeight - crop.cropH / 2)
  })

  it('keeps every tile corner on source pixels after 30, 45, and -45 degree rotation', () => {
    for (const rotation of [30, 45, -45, 35, -180, 180]) {
      const spec = tile({ rotation })
      const transform = detailStripPreviewDrawTransform(spec, imageWidth, imageHeight, canvasWidth, canvasHeight)
      const corners = [
        [0, 0],
        [canvasWidth, 0],
        [0, canvasHeight],
        [canvasWidth, canvasHeight],
      ] as const
      for (const [x, y] of corners) {
        const source = detailStripPreviewSourcePoint(transform, x, y, canvasWidth, canvasHeight)
        expect(source.x).toBeGreaterThanOrEqual(0)
        expect(source.y).toBeGreaterThanOrEqual(0)
        expect(source.x).toBeLessThanOrEqual(imageWidth)
        expect(source.y).toBeLessThanOrEqual(imageHeight)
        const dx = source.x - transform.cx
        const dy = source.y - transform.cy
        expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(Math.hypot(transform.cropW, transform.cropH) / 2 + 1e-6)
      }
    }
  })

  it('flags edge tiles whose rotated window reaches past the photo', () => {
    const interior = detailStripPreviewDrawTransform(tile({ rotation: 45 }), imageWidth, imageHeight, canvasWidth, canvasHeight)
    const interiorWindow = detailStripPreviewSourceWindow(interior)
    expect(interiorWindow.left).toBeGreaterThan(0)
    expect(interiorWindow.top).toBeGreaterThan(0)
    expect(interiorWindow.right).toBeLessThan(imageWidth)
    expect(interiorWindow.bottom).toBeLessThan(imageHeight)

    const edge = detailStripPreviewDrawTransform(
      tile({ cx: 0.08, cy: 0.08, rotation: 45 }),
      imageWidth,
      imageHeight,
      canvasWidth,
      canvasHeight,
    )
    const edgeWindow = detailStripPreviewSourceWindow(edge)
    expect(edgeWindow.left < 0 || edgeWindow.top < 0).toBe(true)
  })

  it('keeps pan direction and zoom crop size unchanged', () => {
    const spec = tile({ rotation: 45 })
    const view = { canvasWidth, canvasHeight, imageWidth, imageHeight }
    const right = panDetailStripTile(spec, { dx: 24, dy: 0 }, view)
    const down = panDetailStripTile(spec, { dx: 0, dy: 30 }, view)
    expect(right.cx).not.toBe(spec.cx)
    expect(down.cy).not.toBe(spec.cy)

    const unrotated = tile()
    const panRight = panDetailStripTile(unrotated, { dx: 24, dy: 0 }, view)
    const panDown = panDetailStripTile(unrotated, { dx: 0, dy: 30 }, view)
    expect(panRight.cx).toBeLessThan(unrotated.cx)
    expect(panRight.cy).toBe(unrotated.cy)
    expect(panDown.cy).toBeLessThan(unrotated.cy)
    expect(panDown.cx).toBe(unrotated.cx)

    const zoomedIn = zoomDetailStripTile(unrotated, 'in')
    const zoomedOut = zoomDetailStripTile(unrotated, 'out')
    const baseCrop = detailStripTileCropPixels(unrotated, imageWidth, imageHeight, canvasWidth, canvasHeight)
    const inCrop = detailStripTileCropPixels(zoomedIn, imageWidth, imageHeight, canvasWidth, canvasHeight)
    const outCrop = detailStripTileCropPixels(zoomedOut, imageWidth, imageHeight, canvasWidth, canvasHeight)
    expect(inCrop.cropH).toBeLessThan(baseCrop.cropH)
    expect(outCrop.cropH).toBeGreaterThan(baseCrop.cropH)
  })
})

describe('server rotated nail tile rendering', () => {
  it('keeps bright source pixels in the tile at 30, 35, 45, and -45 degrees', async () => {
    const photo = await brightPhoto(480, 480)
    for (const rotation of [30, 35, 45, -45]) {
      const png = await renderDetailStripTile(
        photo,
        tile({ rotation, cropSize: 0.32 }),
        STRIP_LAYOUT_DEFAULTS.tileWidth,
        STRIP_LAYOUT_DEFAULTS.tileHeight,
        STRIP_LAYOUT_DEFAULTS.tileRadius,
      )
      const dark = await opaqueDarkPixels(png)
      expect(dark, `rotation ${rotation} exposed ${STRIP_BACKGROUND}`).toEqual([])
    }
  })

  it('covers extractSize hypot(cropW, cropH) + 8 at 35 and 45 degrees', async () => {
    const photo = await brightPhoto(400, 520)
    const spec = tile({ rotation: 45, cropSize: 0.36, zoom: 0.8 })
    const cropH = Math.max(16, (spec.cropSize / spec.zoom) * 400)
    const cropW = cropH * (STRIP_LAYOUT_DEFAULTS.tileWidth / STRIP_LAYOUT_DEFAULTS.tileHeight)
    const extractSize = Math.ceil(Math.hypot(cropW, cropH) + 8)
    expect(extractSize / 2).toBeGreaterThan(Math.hypot(cropW, cropH) / 2)

    for (const rotation of [35, 45]) {
      const png = await renderDetailStripTile(
        photo,
        { ...spec, rotation },
        STRIP_LAYOUT_DEFAULTS.tileWidth,
        STRIP_LAYOUT_DEFAULTS.tileHeight,
        STRIP_LAYOUT_DEFAULTS.tileRadius,
      )
      expect(await opaqueDarkPixels(png)).toEqual([])
    }
  })

  it('uses mirror edges so a near-border tile stays filled after rotation', async () => {
    const photo = await brightPhoto(360, 360)
    const png = await renderDetailStripTile(
      photo,
      tile({ cx: 0.06, cy: 0.07, rotation: 45, cropSize: 0.3 }),
      STRIP_LAYOUT_DEFAULTS.tileWidth,
      STRIP_LAYOUT_DEFAULTS.tileHeight,
      STRIP_LAYOUT_DEFAULTS.tileRadius,
    )
    expect(await opaqueDarkPixels(png)).toEqual([])
  })
})
