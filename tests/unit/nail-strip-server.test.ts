import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { friendlyStripError } from '../../src/lib/nail-strip-generate'
import { stripLayout } from '../../src/lib/nail-strip'
import {
  applyNailQaCorrections,
  applyNailTileVignette,
  compositeNailStrip,
  compositeNailStripFromTiles,
  detailStripTilesFromDetectedNails,
  generateNailStripFromImages,
  isElongatedNailBox,
  mapZoomedCropBoxToFullImage,
  NAIL_ELONGATED_ASPECT,
  NAIL_STRIP_FALLBACK_VISION_MODEL,
  NAIL_STRIP_VISION_MODEL,
  NAIL_TILE_HEIGHT_FILL,
  nailStripVisionConfigured,
  nailPlateLength,
  nailTileCropCenter,
  nailTileCropSize,
  normalizeDetectedNail,
  orientedNailBoxSize,
  parseNailDetectionJson,
  parseNailQaJson,
  pickBetterNailStripPass,
  qaFingerSideRotationDegrees,
  qaOrientationRotationDegrees,
  reconcileCuticleTipWithFingerPosition,
  renderNormalizedNailTile,
  selectBestNails,
  selectQaRefinedNails,
  shouldEscalateNailStripPass,
  stripJsonCodeFences,
  uprightRotationDegrees,
  verifyAndRefineNails,
  type DetectedNail,
  type NailQaTile,
} from '../../src/lib/nail-strip-server'

function nail(partial: Partial<DetectedNail> & Pick<DetectedNail, 'photoIndex' | 'finger'>): DetectedNail {
  return {
    box: { ymin: 100, xmin: 100, ymax: 220, xmax: 180 },
    cuticle: { x: 140, y: 200 },
    tip: { x: 140, y: 120 },
    hand: 'left',
    clarity: 0.9,
    ...partial,
  }
}

describe('strip error messages', () => {
  it('hides gateway auth internals and ANSI codes from staff', () => {
    const message = friendlyStripError(
      new Error('\u001b[31mUnauthenticated request to AI Gateway.\u001b[0m Set AI_GATEWAY_API_KEY.'),
    )
    expect(message).toBe('Nail detection is not configured. Add an AI Gateway or Gemini API key on Vercel.')
    expect(message).not.toMatch(/AI_GATEWAY_API_KEY/)
    expect(message).not.toMatch(/\u001b/)
  })

  it('maps billing and credit errors to a Vercel credits message', () => {
    expect(friendlyStripError(new Error('Payment required: add a credit card to continue.'))).toBe(
      'AI Gateway needs credits or a billing method enabled on Vercel before nail detection can run.',
    )
    expect(friendlyStripError(new Error('Insufficient credits for this request. Quota exceeded (402).'))).toBe(
      'AI Gateway needs credits or a billing method enabled on Vercel before nail detection can run.',
    )
  })

  it('maps auth and missing key errors to a configuration message', () => {
    expect(friendlyStripError(new Error('Request failed with 401 Unauthorized'))).toBe(
      'Nail detection is not configured. Add an AI Gateway or Gemini API key on Vercel.',
    )
    expect(friendlyStripError(new Error('403 Forbidden: VERCEL_OIDC_TOKEN rejected'))).toBe(
      'Nail detection is not configured. Add an AI Gateway or Gemini API key on Vercel.',
    )
  })

  it('maps actual low-detection errors to the sharper photo message', () => {
    expect(
      friendlyStripError(
        new Error('Could not detect clear nails. Try a sharper front-facing photo of the finished set.'),
      ),
    ).toBe('Could not detect clear nails. Try a sharper front-facing photo of the finished set.')
    expect(friendlyStripError(new Error('Need at least 2 clear nail plates to build a close-up strip.'))).toBe(
      'Could not detect clear nails. Try a sharper front-facing photo of the finished set.',
    )
  })

  it('maps unknown provider and parse failures to a temporary error', () => {
    const longGatewayError = `Gateway request failed: ${'x'.repeat(200)}`
    expect(friendlyStripError(new Error(longGatewayError))).toBe(
      'Nail detection hit a temporary error. Please try again.',
    )
    expect(friendlyStripError(new Error('No object generated: could not parse the response.'))).toBe(
      'Nail detection hit a temporary error. Please try again.',
    )
    expect(friendlyStripError(new Error(longGatewayError))).not.toMatch(/Could not detect clear nails/)
  })
})

describe('nail detection JSON fence fallback', () => {
  const sample = {
    nails: [
      {
        photoIndex: 0,
        box: { ymin: 100, xmin: 120, ymax: 220, xmax: 190 },
        cuticle: { x: 155, y: 210 },
        tip: { x: 155, y: 110 },
        finger: 'index',
        hand: 'left',
        clarity: 0.91,
      },
    ],
  }

  it('strips markdown json fences before parsing', () => {
    const fenced = ['```json', JSON.stringify(sample), '```'].join('\n')
    expect(stripJsonCodeFences(fenced)).toBe(JSON.stringify(sample))
    expect(parseNailDetectionJson(fenced)).toEqual(sample)
  })

  it('parses unfenced JSON and a bare nails array', () => {
    expect(parseNailDetectionJson(JSON.stringify(sample))).toEqual(sample)
    expect(parseNailDetectionJson(['```', JSON.stringify(sample.nails), '```'].join('\n'))).toEqual(sample)
  })

  it('rejects invalid JSON after fence stripping', () => {
    expect(() => parseNailDetectionJson('```json\nnot-json\n```')).toThrow(/invalid JSON/)
  })
})

describe('vision configuration', () => {
  it('treats a Gemini API key as configured vision', () => {
    const previous = {
      gateway: process.env.AI_GATEWAY_API_KEY,
      oidc: process.env.VERCEL_OIDC_TOKEN,
      vercel: process.env.VERCEL,
      gemini: process.env.GEMINI_API_KEY,
    }
    delete process.env.AI_GATEWAY_API_KEY
    delete process.env.VERCEL_OIDC_TOKEN
    delete process.env.VERCEL
    process.env.GEMINI_API_KEY = 'test-gemini-key'
    try {
      expect(nailStripVisionConfigured()).toBe(true)
    } finally {
      if (previous.gateway == null) delete process.env.AI_GATEWAY_API_KEY
      else process.env.AI_GATEWAY_API_KEY = previous.gateway
      if (previous.oidc == null) delete process.env.VERCEL_OIDC_TOKEN
      else process.env.VERCEL_OIDC_TOKEN = previous.oidc
      if (previous.vercel == null) delete process.env.VERCEL
      else process.env.VERCEL = previous.vercel
      if (previous.gemini == null) delete process.env.GEMINI_API_KEY
      else process.env.GEMINI_API_KEY = previous.gemini
    }
  })
})

describe('cuticle to tip upright rotation', () => {
  it('keeps an already upright nail at 0 degrees', () => {
    expect(uprightRotationDegrees({ x: 50, y: 80 }, { x: 50, y: 20 })).toBeCloseTo(0, 5)
  })

  it('rotates a nail pointing right by -90 degrees', () => {
    expect(uprightRotationDegrees({ x: 20, y: 50 }, { x: 80, y: 50 })).toBeCloseTo(-90, 5)
  })

  it('rotates an upside-down nail by 180 degrees', () => {
    const degrees = uprightRotationDegrees({ x: 50, y: 20 }, { x: 50, y: 80 })
    expect(Math.abs(degrees)).toBeCloseTo(180, 5)
  })

  it('rotates a -45 degree diagonal nail to upright', () => {
    // Tip up and to the right: image angle is -45 degrees from +x.
    const degrees = uprightRotationDegrees({ x: 20, y: 80 }, { x: 80, y: 20 })
    expect(degrees).toBeCloseTo(-45, 5)
  })
})

describe('best nail selection', () => {
  it('filters low clarity detections and keeps at most five nails', () => {
    const detections = [
      nail({ photoIndex: 0, finger: 'thumb', clarity: 0.91 }),
      nail({ photoIndex: 0, finger: 'index', clarity: 0.88, box: { ymin: 100, xmin: 220, ymax: 220, xmax: 300 } }),
      nail({ photoIndex: 0, finger: 'middle', clarity: 0.86, box: { ymin: 100, xmin: 340, ymax: 220, xmax: 420 } }),
      nail({ photoIndex: 0, finger: 'ring', clarity: 0.84, box: { ymin: 100, xmin: 460, ymax: 220, xmax: 540 } }),
      nail({ photoIndex: 0, finger: 'pinky', clarity: 0.82, box: { ymin: 100, xmin: 580, ymax: 220, xmax: 660 } }),
      nail({ photoIndex: 1, finger: 'thumb', clarity: 0.4, box: { ymin: 40, xmin: 40, ymax: 90, xmax: 90 } }),
    ]
    const selected = selectBestNails(detections)
    expect(selected).toHaveLength(5)
    expect(selected.map((item) => item.finger)).toEqual(['thumb', 'index', 'middle', 'ring', 'pinky'])
    expect(selected.every((item) => item.clarity >= 0.45)).toBe(true)
  })

  it('deduplicates overlapping boxes on the same photo and keeps the sharper nail', () => {
    const detections = [
      nail({
        photoIndex: 0,
        finger: 'index',
        clarity: 0.7,
        box: { ymin: 100, xmin: 100, ymax: 240, xmax: 200 },
      }),
      nail({
        photoIndex: 0,
        finger: 'index',
        clarity: 0.95,
        box: { ymin: 110, xmin: 108, ymax: 236, xmax: 198 },
      }),
      nail({
        photoIndex: 1,
        finger: 'middle',
        clarity: 0.9,
        box: { ymin: 80, xmin: 300, ymax: 210, xmax: 390 },
      }),
    ]
    const selected = selectBestNails(detections)
    expect(selected).toHaveLength(2)
    expect(selected[0]?.clarity).toBe(0.95)
    expect(selected[1]?.finger).toBe('middle')
  })

  it('prefers the sharpest view of each finger across photos', () => {
    const detections = [
      nail({ photoIndex: 0, finger: 'index', clarity: 0.62 }),
      nail({ photoIndex: 1, finger: 'index', clarity: 0.93, box: { ymin: 50, xmin: 50, ymax: 180, xmax: 140 } }),
      nail({ photoIndex: 1, finger: 'middle', clarity: 0.9, box: { ymin: 50, xmin: 180, ymax: 180, xmax: 270 } }),
    ]
    const selected = selectBestNails(detections)
    expect(selected).toHaveLength(2)
    expect(selected[0]?.photoIndex).toBe(1)
    expect(selected[0]?.clarity).toBe(0.93)
  })

  it('requires at least two clear nails and never fills with skin-only tiles', () => {
    expect(selectBestNails([nail({ photoIndex: 0, finger: 'thumb', clarity: 0.9 })])).toEqual([])
    expect(
      selectBestNails([
        nail({ photoIndex: 0, finger: 'thumb', clarity: 0.2 }),
        nail({ photoIndex: 0, finger: 'index', clarity: 0.3 }),
      ]),
    ).toEqual([])
  })

  it('sorts unknown fingers left to right', () => {
    const detections = [
      nail({
        photoIndex: 0,
        finger: 'unknown',
        clarity: 0.8,
        box: { ymin: 100, xmin: 400, ymax: 200, xmax: 470 },
        cuticle: { x: 435, y: 190 },
        tip: { x: 435, y: 110 },
      }),
      nail({
        photoIndex: 0,
        finger: 'unknown',
        clarity: 0.85,
        box: { ymin: 100, xmin: 120, ymax: 200, xmax: 190 },
        cuticle: { x: 155, y: 190 },
        tip: { x: 155, y: 110 },
      }),
    ]
    const selected = selectBestNails(detections)
    expect(selected.map((item) => item.box.xmin)).toEqual([120, 400])
  })
})

type MarkerNail = {
  cx: number
  cy: number
  length: number
  width: number
  angleDeg: number
}

function paintOrientedNail(
  data: Buffer,
  width: number,
  height: number,
  nailSpec: MarkerNail,
) {
  const rad = (nailSpec.angleDeg * Math.PI) / 180
  const tipDx = Math.cos(rad)
  const tipDy = Math.sin(rad)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = x - nailSpec.cx
      const dy = y - nailSpec.cy
      const along = dx * tipDx + dy * tipDy
      const across = -dx * tipDy + dy * tipDx
      if (Math.abs(across) > nailSpec.width / 2) continue
      if (along < -nailSpec.length / 2 || along > nailSpec.length / 2) continue
      const i = (y * width + x) * 3
      const tipBand = along > nailSpec.length / 2 - 8
      const cuticleBand = along < -nailSpec.length / 2 + 8
      if (tipBand) {
        data[i] = 255
        data[i + 1] = 255
        data[i + 2] = 255
      } else if (cuticleBand) {
        data[i] = 20
        data[i + 1] = 220
        data[i + 2] = 40
      } else {
        data[i] = 220
        data[i + 1] = 40
        data[i + 2] = 120
      }
    }
  }
}

function detectionFromSpec(photoIndex: number, spec: MarkerNail, width: number, height: number, finger: DetectedNail['finger']): DetectedNail {
  const rad = (spec.angleDeg * Math.PI) / 180
  const tip = {
    x: ((spec.cx + Math.cos(rad) * (spec.length / 2)) / width) * 1000,
    y: ((spec.cy + Math.sin(rad) * (spec.length / 2)) / height) * 1000,
  }
  const cuticle = {
    x: ((spec.cx - Math.cos(rad) * (spec.length / 2)) / width) * 1000,
    y: ((spec.cy - Math.sin(rad) * (spec.length / 2)) / height) * 1000,
  }
  const xs = [tip.x, cuticle.x]
  const ys = [tip.y, cuticle.y]
  const padX = (spec.width / width) * 1000
  const padY = (spec.width / height) * 1000
  return {
    photoIndex,
    finger,
    hand: 'right',
    clarity: 0.95,
    cuticle,
    tip,
    box: {
      xmin: Math.min(...xs) - padX,
      xmax: Math.max(...xs) + padX,
      ymin: Math.min(...ys) - padY,
      ymax: Math.max(...ys) + padY,
    },
  }
}

async function centroid(
  png: Buffer,
  match: (r: number, g: number, b: number) => boolean,
): Promise<{ x: number; y: number; count: number }> {
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true })
  let count = 0
  let x = 0
  let y = 0
  for (let py = 0; py < info.height; py += 1) {
    for (let px = 0; px < info.width; px += 1) {
      const i = (py * info.width + px) * info.channels
      if (!match(data[i] || 0, data[i + 1] || 0, data[i + 2] || 0)) continue
      count += 1
      x += px
      y += py
    }
  }
  return { x: count ? x / count : 0, y: count ? y / count : 0, count }
}

describe('sharp nail strip compositing', () => {
  it('rotates synthetic nails upright, centers them, and returns exact slice bounds', async () => {
    const width = 640
    const height = 420
    const raw = Buffer.alloc(width * height * 3, 30)
    const specs: MarkerNail[] = [
      { cx: 120, cy: 210, length: 90, width: 36, angleDeg: 0 },
      { cx: 320, cy: 210, length: 90, width: 36, angleDeg: 90 },
      { cx: 520, cy: 210, length: 90, width: 36, angleDeg: 180 },
    ]
    for (const spec of specs) paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const detections = [
      detectionFromSpec(0, specs[0]!, width, height, 'index'),
      detectionFromSpec(0, specs[1]!, width, height, 'middle'),
      detectionFromSpec(0, specs[2]!, width, height, 'ring'),
    ]

    const generated = await generateNailStripFromImages([photo], detections)
    const layout = stripLayout(3)
    expect(generated.width).toBe(layout.width)
    expect(generated.height).toBe(layout.height)
    expect(generated.slices).toHaveLength(3)
    expect(generated.slices[0]?.x).toBeCloseTo(layout.tiles[0]!.x / layout.width, 5)
    expect(generated.slices[1]?.width).toBeCloseTo(layout.tileWidth / layout.width, 5)

    for (let index = 0; index < 3; index += 1) {
      const slot = layout.tiles[index]!
      const tile = await sharp(generated.png)
        .extract({ left: slot.x, top: slot.y, width: slot.width, height: slot.height })
        .png()
        .toBuffer()
      const tip = await centroid(tile, (r, g, b) => r > 240 && g > 240 && b > 240)
      const cuticle = await centroid(tile, (r, g, b) => g > 180 && r < 80 && b < 90)
      expect(tip.count).toBeGreaterThan(8)
      expect(cuticle.count).toBeGreaterThan(8)
      expect(tip.y).toBeLessThan(cuticle.y)
      expect(Math.abs(tip.x - slot.width / 2)).toBeLessThan(28)
      expect(Math.abs(cuticle.x - slot.width / 2)).toBeLessThan(28)
    }
  })

  it('composites a strip from already selected nails', async () => {
    const width = 300
    const height = 300
    const raw = Buffer.alloc(width * height * 3, 24)
    const specs: MarkerNail[] = [
      { cx: 90, cy: 150, length: 80, width: 32, angleDeg: -45 },
      { cx: 210, cy: 150, length: 80, width: 32, angleDeg: -90 },
    ]
    for (const spec of specs) paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const nails = [
      detectionFromSpec(0, specs[0]!, width, height, 'thumb'),
      detectionFromSpec(0, specs[1]!, width, height, 'index'),
    ]
    const generated = await compositeNailStrip([photo], nails)
    expect(generated.png.length).toBeGreaterThan(100)
    expect(generated.slices).toHaveLength(2)
  })

  it('renders a strip from saved tile crops without calling vision', async () => {
    const width = 300
    const height = 300
    const raw = Buffer.alloc(width * height * 3, 24)
    const specs: MarkerNail[] = [
      { cx: 90, cy: 150, length: 80, width: 32, angleDeg: -90 },
      { cx: 210, cy: 150, length: 80, width: 32, angleDeg: -90 },
    ]
    for (const spec of specs) paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const nails = [
      detectionFromSpec(0, specs[0]!, width, height, 'thumb'),
      detectionFromSpec(0, specs[1]!, width, height, 'index'),
    ]
    const tiles = await detailStripTilesFromDetectedNails([photo], nails, [{ photoIndex: 0, photoId: 11 }])
    expect(tiles).toHaveLength(2)
    expect(tiles[0]?.photoId).toBe(11)
    const generated = await compositeNailStripFromTiles([photo], tiles)
    expect(generated.png.length).toBeGreaterThan(100)
    expect(generated.slices).toHaveLength(2)
    const meta = await sharp(generated.png).metadata()
    expect(meta.format).toBe('png')
  })
})

describe('nail box normalization', () => {
  it('parses Gemini native box_2d detections', () => {
    const parsed = parseNailDetectionJson(
      JSON.stringify({
        nails: [
          {
            box_2d: [100, 120, 220, 190],
            cuticle: { x: 155, y: 210 },
            tip: { x: 155, y: 110 },
            finger: 'index',
            hand: 'left',
            fingerPosition: 'bottom',
            clarity: 0.91,
          },
        ],
      }),
    )
    expect(parsed.nails[0]?.box).toEqual({ ymin: 100, xmin: 120, ymax: 220, xmax: 190 })
    expect(parsed.nails[0]?.fingerPosition).toBe('bottom')
  })

  it('rejects boxes that are too large or too small', () => {
    expect(
      normalizeDetectedNail(
        nail({
          photoIndex: 0,
          finger: 'index',
          box: { ymin: 10, xmin: 10, ymax: 520, xmax: 80 },
        }),
        1,
      ),
    ).toBeNull()
    expect(
      normalizeDetectedNail(
        nail({
          photoIndex: 0,
          finger: 'index',
          box: { ymin: 100, xmin: 100, ymax: 110, xmax: 110 },
        }),
        1,
      ),
    ).toBeNull()
  })

  it('clamps drifted cuticle and tip keypoints onto the nail box', () => {
    const normalized = normalizeDetectedNail(
      nail({
        photoIndex: 0,
        finger: 'middle',
        box: { ymin: 100, xmin: 100, ymax: 220, xmax: 180 },
        cuticle: { x: 920, y: 940 },
        tip: { x: 140, y: 110 },
      }),
      1,
    )
    expect(normalized).not.toBeNull()
    expect(normalized?.cuticle.x).toBeGreaterThanOrEqual(100)
    expect(normalized?.cuticle.x).toBeLessThanOrEqual(180)
    expect(normalized?.cuticle.y).toBeGreaterThanOrEqual(100)
    expect(normalized?.cuticle.y).toBeLessThanOrEqual(220)
    expect(normalized?.tip).toEqual({ x: 140, y: 110 })
  })
})

describe('box-centered full-bleed tiles', () => {
  it('sizes a tighter crop so the nail plate fills most of the tile height', () => {
    const crop = nailTileCropSize(40, 80, 220, 280)
    expect(crop.cropW / crop.cropH).toBeCloseTo(220 / 280, 5)
    expect(NAIL_TILE_HEIGHT_FILL).toBeGreaterThanOrEqual(0.72)
    expect(NAIL_TILE_HEIGHT_FILL).toBeLessThanOrEqual(0.78)
    expect(crop.cropH).toBeCloseTo(80 / NAIL_TILE_HEIGHT_FILL, 5)
    expect(80 / crop.cropH).toBeGreaterThanOrEqual(0.72)
    expect(80 / crop.cropH).toBeLessThanOrEqual(0.78)

    const plateCrop = nailTileCropSize(68, 164, 220, 280, {
      nailLength: 164,
      nailWidth: 68,
      plateLength: 96,
    })
    expect(plateCrop.cropH).toBeCloseTo(96 / NAIL_TILE_HEIGHT_FILL, 5)
    expect(96 / plateCrop.cropH).toBeGreaterThanOrEqual(0.72)
    expect(96 / plateCrop.cropH).toBeLessThanOrEqual(0.78)
    expect(nailPlateLength({ x: 100, y: 148 }, { x: 100, y: 52 })).toBeCloseTo(96, 5)
  })

  it('clamps an over-tall finger-shaft box relative to nail width', () => {
    const crop = nailTileCropSize(36, 180, 220, 280)
    expect(isElongatedNailBox(crop.nailLength, crop.nailWidth)).toBe(true)
    expect(crop.nailLength).toBeGreaterThan(NAIL_ELONGATED_ASPECT * crop.nailWidth)
    expect(crop.cropH).toBeCloseTo((NAIL_ELONGATED_ASPECT * 36) / NAIL_TILE_HEIGHT_FILL, 5)
    expect(crop.cropH).toBeLessThan(180 / NAIL_TILE_HEIGHT_FILL)
  })

  it('measures elongation in the nail oriented frame and biases the crop center', () => {
    const box = { xmin: 80, ymin: 20, xmax: 120, ymax: 220 }
    const cuticle = { x: 100, y: 70 }
    const tip = { x: 100, y: 40 }
    const oriented = orientedNailBoxSize(box, cuticle, tip)
    expect(oriented.nailLength).toBeCloseTo(200, 5)
    expect(oriented.nailWidth).toBeCloseTo(40, 5)
    expect(isElongatedNailBox(oriented.nailLength, oriented.nailWidth)).toBe(true)
    expect(nailTileCropCenter(box, cuticle, tip)).toEqual({ x: 100, y: 55 })
    expect(nailTileCropCenter(box, { x: 100, y: 250 }, { x: 100, y: 230 })).toEqual({ x: 100, y: 220 })
  })

  it('renders a narrow nail without dark vertical padding bars', async () => {
    const width = 360
    const height = 360
    const raw = Buffer.alloc(width * height * 3)
    for (let i = 0; i < raw.length; i += 3) {
      raw[i] = 168
      raw[i + 1] = 132
      raw[i + 2] = 118
    }
    const spec: MarkerNail = { cx: 180, cy: 180, length: 96, width: 22, angleDeg: -90 }
    paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const detection = detectionFromSpec(0, spec, width, height, 'index')
    const layout = stripLayout(2)
    const tile = await renderNormalizedNailTile(photo, detection, layout.tileWidth, layout.tileHeight, layout.tileRadius)
    const { data, info } = await sharp(tile).raw().toBuffer({ resolveWithObject: true })
    let paintedMinY = info.height
    let paintedMaxY = 0
    for (let y = 0; y < info.height; y += 1) {
      for (let x = 0; x < info.width; x += 1) {
        const i = (y * info.width + x) * info.channels
        const r = data[i] || 0
        const g = data[i + 1] || 0
        const b = data[i + 2] || 0
        const painted = (r > 180 && g < 90 && b > 70) || (r > 200 && g > 200 && b > 200) || (g > 140 && r < 90)
        if (!painted) continue
        paintedMinY = Math.min(paintedMinY, y)
        paintedMaxY = Math.max(paintedMaxY, y)
      }
    }
    const paintedFill = (paintedMaxY - paintedMinY + 1) / info.height
    expect(paintedFill).toBeGreaterThanOrEqual(0.72)
    expect(paintedFill).toBeLessThanOrEqual(0.82)

    const sample = (x: number, y: number) => {
      const i = (y * info.width + x) * info.channels
      return { r: data[i] || 0, g: data[i + 1] || 0, b: data[i + 2] || 0, a: data[i + 3] ?? 255 }
    }
    const left = sample(8, Math.round(info.height / 2))
    const right = sample(info.width - 9, Math.round(info.height / 2))
    const isDarkBar = (pixel: { r: number; g: number; b: number; a: number }) =>
      pixel.a > 200 && pixel.r < 24 && pixel.g < 24 && pixel.b < 24
    expect(isDarkBar(left)).toBe(false)
    expect(isDarkBar(right)).toBe(false)
    expect(left.r).toBeGreaterThan(70)
    expect(right.r).toBeGreaterThan(70)

    const tip = await centroid(tile, (r, g, b) => r > 200 && g > 200 && b > 200)
    const cuticleMark = await centroid(tile, (r, g, b) => g > 140 && r < 90 && b < 100)
    expect(tip.count).toBeGreaterThan(8)
    expect(cuticleMark.count).toBeGreaterThan(8)
    expect(tip.y).toBeLessThan(cuticleMark.y)
    expect(Math.abs((tip.x + cuticleMark.x) / 2 - layout.tileWidth / 2)).toBeLessThan(24)
  })

  it('keeps the crop on the box center even when keypoints drift', async () => {
    const width = 400
    const height = 300
    const raw = Buffer.alloc(width * height * 3, 40)
    const spec: MarkerNail = { cx: 200, cy: 150, length: 88, width: 34, angleDeg: -90 }
    paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const detection = detectionFromSpec(0, spec, width, height, 'ring')
    detection.cuticle = { x: 40, y: 40 }
    detection.tip = { x: 60, y: 20 }
    const layout = stripLayout(2)
    const tile = await renderNormalizedNailTile(photo, detection, layout.tileWidth, layout.tileHeight, layout.tileRadius)
    const painted = await centroid(tile, (r, g, b) => r > 180 && g < 80 && b > 80)
    expect(painted.count).toBeGreaterThan(20)
    expect(Math.abs(painted.x - layout.tileWidth / 2)).toBeLessThan(36)
    expect(Math.abs(painted.y - layout.tileHeight / 2)).toBeLessThan(48)
  })

  it('zooms an elongated finger-shaft box onto the painted nail plate', async () => {
    const width = 240
    const height = 360
    const raw = Buffer.alloc(width * height * 3)
    for (let i = 0; i < raw.length; i += 3) {
      raw[i] = 176
      raw[i + 1] = 138
      raw[i + 2] = 122
    }
    const spec: MarkerNail = { cx: 120, cy: 70, length: 72, width: 28, angleDeg: -90 }
    paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const detection = detectionFromSpec(0, spec, width, height, 'index')
    detection.box = { xmin: 380, ymin: 80, xmax: 620, ymax: 860 }
    const layout = stripLayout(2)
    const tile = await renderNormalizedNailTile(photo, detection, layout.tileWidth, layout.tileHeight, layout.tileRadius)
    const painted = await centroid(tile, (r, g, b) => r > 160 && g < 90 && b > 70)
    expect(painted.count).toBeGreaterThan(40)
    expect(Math.abs(painted.x - layout.tileWidth / 2)).toBeLessThan(36)
    expect(Math.abs(painted.y - layout.tileHeight / 2)).toBeLessThan(56)
  })

  it('renders a vignetted PNG at the exact tile dimensions', async () => {
    const width = 320
    const height = 320
    const raw = Buffer.alloc(width * height * 3, 210)
    const spec: MarkerNail = { cx: 160, cy: 160, length: 88, width: 34, angleDeg: -90 }
    paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const detection = detectionFromSpec(0, spec, width, height, 'middle')
    const layout = stripLayout(2)
    const tile = await renderNormalizedNailTile(photo, detection, layout.tileWidth, layout.tileHeight, layout.tileRadius)
    const meta = await sharp(tile).metadata()
    expect(meta.format).toBe('png')
    expect(meta.width).toBe(layout.tileWidth)
    expect(meta.height).toBe(layout.tileHeight)

    const { data, info } = await sharp(tile).raw().toBuffer({ resolveWithObject: true })
    const sample = (x: number, y: number) => {
      const i = (y * info.width + x) * info.channels
      return { r: data[i] || 0, g: data[i + 1] || 0, b: data[i + 2] || 0, a: data[i + 3] ?? 255 }
    }
    const center = sample(Math.round(info.width / 2), Math.round(info.height / 2))
    const corner = sample(2, 2)
    expect(center.a).toBeGreaterThan(200)
    expect(center.r).toBeGreaterThan(160)
    expect(corner.a).toBeLessThan(40)

    const flat = await sharp({
      create: { width: layout.tileWidth, height: layout.tileHeight, channels: 3, background: { r: 220, g: 220, b: 220 } },
    })
      .png()
      .toBuffer()
    const vignetted = await applyNailTileVignette(flat, layout.tileWidth, layout.tileHeight)
    const vignettePixels = await sharp(vignetted).raw().toBuffer({ resolveWithObject: true })
    const vignetteSample = (x: number, y: number) => {
      const i = (y * vignettePixels.info.width + x) * vignettePixels.info.channels
      return {
        r: vignettePixels.data[i] || 0,
        g: vignettePixels.data[i + 1] || 0,
        b: vignettePixels.data[i + 2] || 0,
      }
    }
    const vignetteCenter = vignetteSample(Math.round(layout.tileWidth / 2), Math.round(layout.tileHeight / 2))
    const vignetteCorner = vignetteSample(0, 0)
    expect(vignetteCenter.r).toBeGreaterThan(214)
    expect(vignetteCorner.r).toBeLessThan(vignetteCenter.r - 40)
    expect(vignetteCorner.r).toBeGreaterThan(90)
  })
})

describe('QA refinement', () => {
  it('parses numbered QA tile results', () => {
    const parsed = parseNailQaJson(
      JSON.stringify({
        tiles: [
          { index: 0, tileContent: 'centered_nail', fingerSide: 'bottom', score: 0.93 },
          { index: 1, tileContent: 'background_or_fabric', fingerSide: 'unclear', score: 0.12 },
        ],
      }),
    )
    expect(parsed).toHaveLength(2)
    expect(parsed[1]?.tileContent).toBe('background_or_fabric')
  })

  it('maps fingerSide to a deterministic upright rotation', () => {
    expect(qaFingerSideRotationDegrees('bottom')).toBe(0)
    expect(qaFingerSideRotationDegrees('unclear')).toBe(0)
    expect(qaFingerSideRotationDegrees('top')).toBe(180)
    expect(qaFingerSideRotationDegrees('left')).toBe(-90)
    expect(qaFingerSideRotationDegrees('right')).toBe(90)
  })

  it('rejects background_or_fabric and mostly_finger_or_skin tiles', () => {
    const candidates = [
      nail({ photoIndex: 0, finger: 'thumb' }),
      nail({ photoIndex: 0, finger: 'index', box: { ymin: 100, xmin: 220, ymax: 220, xmax: 300 } }),
      nail({ photoIndex: 0, finger: 'middle', box: { ymin: 100, xmin: 340, ymax: 220, xmax: 420 } }),
      nail({ photoIndex: 0, finger: 'ring', box: { ymin: 100, xmin: 460, ymax: 220, xmax: 540 } }),
    ]
    const qa: NailQaTile[] = [
      { index: 0, tileContent: 'background_or_fabric', fingerSide: 'unclear', score: 0.1 },
      { index: 1, tileContent: 'mostly_finger_or_skin', fingerSide: 'bottom', score: 0.2 },
      { index: 2, tileContent: 'centered_nail', fingerSide: 'bottom', score: 0.91 },
      { index: 3, tileContent: 'clipped_nail', fingerSide: 'bottom', score: 0.7 },
    ]
    const corrected = applyNailQaCorrections(candidates, qa)
    expect(corrected.map((item) => item.finger)).toEqual(['middle', 'ring'])
    expect(corrected.map((item) => item.tileContent)).toEqual(['centered_nail', 'clipped_nail'])
  })

  it('drops rejected tiles and applies fingerSide rotations', () => {
    const candidates = [
      nail({ photoIndex: 0, finger: 'thumb' }),
      nail({ photoIndex: 0, finger: 'index', box: { ymin: 100, xmin: 220, ymax: 220, xmax: 300 } }),
      nail({ photoIndex: 0, finger: 'middle', box: { ymin: 100, xmin: 340, ymax: 220, xmax: 420 } }),
      nail({ photoIndex: 0, finger: 'ring', box: { ymin: 100, xmin: 460, ymax: 220, xmax: 540 } }),
    ]
    const qa: NailQaTile[] = [
      { index: 0, tileContent: 'mostly_finger_or_skin', fingerSide: 'bottom', score: 0.1 },
      { index: 1, tileContent: 'centered_nail', fingerSide: 'top', score: 0.91 },
      { index: 2, tileContent: 'centered_nail', fingerSide: 'left', score: 0.88 },
      { index: 3, tileContent: 'centered_nail', fingerSide: 'right', score: 0.86 },
    ]
    const corrected = applyNailQaCorrections(candidates, qa)
    expect(corrected.map((item) => item.finger)).toEqual(['index', 'middle', 'ring'])
    expect(corrected[0]?.extraRotation).toBe(180)
    expect(corrected[1]?.extraRotation).toBe(-90)
    expect(corrected[2]?.extraRotation).toBe(90)

    const selected = selectQaRefinedNails(corrected)
    expect(selected).toHaveLength(3)
    expect(selected.map((item) => item.finger)).toEqual(['index', 'middle', 'ring'])
  })

  it('prefers centered_nail tiles over clipped_nail tiles when ranking', () => {
    const nails = [
      nail({ photoIndex: 0, finger: 'thumb', tileContent: 'centered_nail', qaScore: 0.61 }),
      nail({
        photoIndex: 0,
        finger: 'index',
        tileContent: 'centered_nail',
        qaScore: 0.62,
        box: { ymin: 100, xmin: 220, ymax: 220, xmax: 300 },
      }),
      nail({
        photoIndex: 0,
        finger: 'middle',
        tileContent: 'centered_nail',
        qaScore: 0.63,
        box: { ymin: 100, xmin: 340, ymax: 220, xmax: 420 },
      }),
      nail({
        photoIndex: 0,
        finger: 'ring',
        tileContent: 'centered_nail',
        qaScore: 0.64,
        box: { ymin: 100, xmin: 460, ymax: 220, xmax: 540 },
      }),
      nail({
        photoIndex: 0,
        finger: 'pinky',
        tileContent: 'centered_nail',
        qaScore: 0.65,
        box: { ymin: 100, xmin: 580, ymax: 220, xmax: 660 },
      }),
      nail({
        photoIndex: 0,
        finger: 'unknown',
        tileContent: 'clipped_nail',
        qaScore: 0.99,
        box: { ymin: 100, xmin: 700, ymax: 220, xmax: 780 },
      }),
    ]
    const selected = selectQaRefinedNails(nails)
    expect(selected).toHaveLength(5)
    expect(selected.every((item) => item.tileContent === 'centered_nail')).toBe(true)
    expect(selected.map((item) => item.finger)).toEqual(['thumb', 'index', 'middle', 'ring', 'pinky'])
  })

  it('flips an upside-down tile 180 degrees after QA', async () => {
    const width = 320
    const height = 320
    const raw = Buffer.alloc(width * height * 3, 36)
    const spec: MarkerNail = { cx: 160, cy: 160, length: 90, width: 34, angleDeg: -90 }
    paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const upright = detectionFromSpec(0, spec, width, height, 'index')
    const swapped: DetectedNail = {
      ...upright,
      cuticle: upright.tip,
      tip: upright.cuticle,
    }
    const layout = stripLayout(2)
    const before = await renderNormalizedNailTile(photo, swapped, layout.tileWidth, layout.tileHeight, layout.tileRadius)
    const beforeTip = await centroid(before, (r, g, b) => r > 240 && g > 240 && b > 240)
    const beforeCuticle = await centroid(before, (r, g, b) => g > 180 && r < 80 && b < 90)
    expect(beforeTip.y).toBeGreaterThan(beforeCuticle.y)

    const [corrected] = applyNailQaCorrections(
      [swapped, nail({ photoIndex: 0, finger: 'middle' })],
      [
        { index: 0, tileContent: 'centered_nail', fingerSide: 'top', score: 0.9 },
        { index: 1, tileContent: 'centered_nail', fingerSide: 'bottom', score: 0.8 },
      ],
    )
    const after = await renderNormalizedNailTile(
      photo,
      corrected!,
      layout.tileWidth,
      layout.tileHeight,
      layout.tileRadius,
    )
    const afterTip = await centroid(after, (r, g, b) => r > 240 && g > 240 && b > 240)
    const afterCuticle = await centroid(after, (r, g, b) => g > 180 && r < 80 && b < 90)
    expect(afterTip.y).toBeLessThan(afterCuticle.y)
  })

  it('rotates a left fingerSide tile by -90 degrees', async () => {
    const width = 320
    const height = 320
    const raw = Buffer.alloc(width * height * 3, 36)
    const spec: MarkerNail = { cx: 160, cy: 160, length: 90, width: 34, angleDeg: 0 }
    paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const sideways = detectionFromSpec(0, spec, width, height, 'index')
    sideways.cuticle = { x: spec.cx / width * 1000, y: (spec.cy + 20) / height * 1000 }
    sideways.tip = { x: spec.cx / width * 1000, y: (spec.cy - 20) / height * 1000 }
    const layout = stripLayout(2)
    const before = await renderNormalizedNailTile(photo, sideways, layout.tileWidth, layout.tileHeight, layout.tileRadius)
    const beforeTip = await centroid(before, (r, g, b) => r > 240 && g > 240 && b > 240)
    expect(beforeTip.x).toBeGreaterThan(layout.tileWidth / 2)

    const [corrected] = applyNailQaCorrections(
      [sideways],
      [{ index: 0, tileContent: 'centered_nail', fingerSide: 'left', score: 0.9 }],
    )
    expect(corrected?.extraRotation).toBe(-90)
    const after = await renderNormalizedNailTile(
      photo,
      corrected!,
      layout.tileWidth,
      layout.tileHeight,
      layout.tileRadius,
    )
    const afterTip = await centroid(after, (r, g, b) => r > 240 && g > 240 && b > 240)
    const afterCuticle = await centroid(after, (r, g, b) => g > 180 && r < 80 && b < 90)
    expect(afterTip.y).toBeLessThan(afterCuticle.y)
    expect(Math.abs(afterTip.x - layout.tileWidth / 2)).toBeLessThan(28)
  })

  it('rotates a right fingerSide tile by +90 degrees', async () => {
    const width = 320
    const height = 320
    const raw = Buffer.alloc(width * height * 3, 36)
    const spec: MarkerNail = { cx: 160, cy: 160, length: 90, width: 34, angleDeg: 180 }
    paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const sideways = detectionFromSpec(0, spec, width, height, 'index')
    sideways.cuticle = { x: spec.cx / width * 1000, y: (spec.cy + 20) / height * 1000 }
    sideways.tip = { x: spec.cx / width * 1000, y: (spec.cy - 20) / height * 1000 }
    const layout = stripLayout(2)
    const before = await renderNormalizedNailTile(photo, sideways, layout.tileWidth, layout.tileHeight, layout.tileRadius)
    const beforeTip = await centroid(before, (r, g, b) => r > 240 && g > 240 && b > 240)
    expect(beforeTip.x).toBeLessThan(layout.tileWidth / 2)

    const [corrected] = applyNailQaCorrections(
      [sideways],
      [{ index: 0, tileContent: 'centered_nail', fingerSide: 'right', score: 0.9 }],
    )
    expect(corrected?.extraRotation).toBe(90)
    const after = await renderNormalizedNailTile(
      photo,
      corrected!,
      layout.tileWidth,
      layout.tileHeight,
      layout.tileRadius,
    )
    const afterTip = await centroid(after, (r, g, b) => r > 240 && g > 240 && b > 240)
    const afterCuticle = await centroid(after, (r, g, b) => g > 180 && r < 80 && b < 90)
    expect(afterTip.y).toBeLessThan(afterCuticle.y)
    expect(Math.abs(afterTip.x - layout.tileWidth / 2)).toBeLessThan(28)
  })

  it('falls back to the initial selection when the QA call fails', async () => {
    const width = 300
    const height = 300
    const raw = Buffer.alloc(width * height * 3, 24)
    const specs: MarkerNail[] = [
      { cx: 90, cy: 150, length: 80, width: 32, angleDeg: -90 },
      { cx: 210, cy: 150, length: 80, width: 32, angleDeg: -90 },
    ]
    for (const spec of specs) paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const detections = [
      detectionFromSpec(0, specs[0]!, width, height, 'thumb'),
      detectionFromSpec(0, specs[1]!, width, height, 'index'),
    ]
    const refined = await verifyAndRefineNails([photo], detections, async () => {
      throw new Error('temporary QA timeout')
    })
    expect(refined).toEqual(selectBestNails(detections))
  })
})

describe('fallback detector escalation', () => {
  async function photoWithNails(count: number): Promise<{ photo: Buffer; detections: DetectedNail[] }> {
    const width = 640
    const height = 280
    const raw = Buffer.alloc(width * height * 3, 28)
    const specs: MarkerNail[] = Array.from({ length: count }, (_, index) => ({
      cx: 90 + index * 140,
      cy: 140,
      length: 84,
      width: 32,
      angleDeg: -90,
    }))
    for (const spec of specs) paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const fingers: DetectedNail['finger'][] = ['thumb', 'index', 'middle', 'ring', 'pinky']
    return {
      photo,
      detections: specs.map((spec, index) => detectionFromSpec(0, spec, width, height, fingers[index]!)),
    }
  }

  function centeredQa(tileCount: number, score = 0.9): NailQaTile[] {
    return Array.from({ length: tileCount }, (_, index) => ({
      index,
      tileContent: 'centered_nail' as const,
      fingerSide: 'bottom' as const,
      score,
    }))
  }

  it('escalates when the primary pass yields fewer than 3 centered nails', async () => {
    const primary = await photoWithNails(2)
    const fallback = await photoWithNails(4)
    const models: string[] = []
    const generated = await generateNailStripFromImages([primary.photo], undefined, {
      detect: async (_photos, model) => {
        models.push(model)
        return models.length === 1 ? primary.detections : fallback.detections
      },
      inspect: async (_sheet, tileCount) => centeredQa(tileCount, 0.88),
    })
    expect(models).toHaveLength(2)
    expect(models[0]).toBe(NAIL_STRIP_VISION_MODEL)
    expect(models[1]).toBe(NAIL_STRIP_FALLBACK_VISION_MODEL)
    expect(generated.nails).toHaveLength(4)
    expect(generated.nails.every((item) => item.tileContent === 'centered_nail')).toBe(true)
  })

  it('keeps the primary pass when it already has 3 centered nails', async () => {
    const primary = await photoWithNails(3)
    const models: string[] = []
    const generated = await generateNailStripFromImages([primary.photo], undefined, {
      detect: async (_photos, model) => {
        models.push(model)
        return primary.detections
      },
      inspect: async (_sheet, tileCount) => centeredQa(tileCount, 0.91),
    })
    expect(models).toEqual([NAIL_STRIP_VISION_MODEL])
    expect(generated.nails).toHaveLength(3)
    expect(shouldEscalateNailStripPass(generated.nails)).toBe(false)
  })

  it('breaks centered-nail ties by the higher average QA score', () => {
    const primary = [
      nail({ photoIndex: 0, finger: 'thumb', tileContent: 'centered_nail', qaScore: 0.7 }),
      nail({ photoIndex: 0, finger: 'index', tileContent: 'centered_nail', qaScore: 0.72 }),
    ]
    const fallback = [
      nail({ photoIndex: 0, finger: 'thumb', tileContent: 'centered_nail', qaScore: 0.91 }),
      nail({ photoIndex: 0, finger: 'index', tileContent: 'centered_nail', qaScore: 0.93 }),
    ]
    expect(pickBetterNailStripPass(primary, fallback)).toEqual(fallback)
    expect(shouldEscalateNailStripPass(primary)).toBe(true)
  })

  it('defaults the fallback vision model to the primary flash model', () => {
    expect(NAIL_STRIP_FALLBACK_VISION_MODEL).toBe(
      process.env.NAIL_STRIP_FALLBACK_VISION_MODEL || NAIL_STRIP_VISION_MODEL,
    )
    expect(NAIL_STRIP_VISION_MODEL).toBe(process.env.NAIL_STRIP_VISION_MODEL || 'google/gemini-2.5-flash')
  })
})

describe('cuticle tip reconciliation', () => {
  it('swaps inverted keypoints when the finger attaches at the bottom', () => {
    const reconciled = reconcileCuticleTipWithFingerPosition({ x: 50, y: 20 }, { x: 50, y: 80 }, 'bottom')
    expect(reconciled.cuticle).toEqual({ x: 50, y: 80 })
    expect(reconciled.tip).toEqual({ x: 50, y: 20 })
  })

  it('swaps inverted keypoints when the finger attaches at the top', () => {
    const reconciled = reconcileCuticleTipWithFingerPosition({ x: 50, y: 80 }, { x: 50, y: 20 }, 'top')
    expect(reconciled.cuticle).toEqual({ x: 50, y: 20 })
    expect(reconciled.tip).toEqual({ x: 50, y: 80 })
  })

  it('swaps inverted keypoints when the finger attaches at the left', () => {
    const reconciled = reconcileCuticleTipWithFingerPosition({ x: 80, y: 50 }, { x: 20, y: 50 }, 'left')
    expect(reconciled.cuticle).toEqual({ x: 20, y: 50 })
    expect(reconciled.tip).toEqual({ x: 80, y: 50 })
  })

  it('swaps inverted keypoints when the finger attaches at the right', () => {
    const reconciled = reconcileCuticleTipWithFingerPosition({ x: 20, y: 50 }, { x: 80, y: 50 }, 'right')
    expect(reconciled.cuticle).toEqual({ x: 80, y: 50 })
    expect(reconciled.tip).toEqual({ x: 20, y: 50 })
  })

  it('keeps already consistent keypoints for each finger side', () => {
    expect(reconcileCuticleTipWithFingerPosition({ x: 50, y: 80 }, { x: 50, y: 20 }, 'bottom')).toEqual({
      cuticle: { x: 50, y: 80 },
      tip: { x: 50, y: 20 },
    })
    expect(reconcileCuticleTipWithFingerPosition({ x: 50, y: 20 }, { x: 50, y: 80 }, 'top')).toEqual({
      cuticle: { x: 50, y: 20 },
      tip: { x: 50, y: 80 },
    })
    expect(reconcileCuticleTipWithFingerPosition({ x: 20, y: 50 }, { x: 80, y: 50 }, 'left')).toEqual({
      cuticle: { x: 20, y: 50 },
      tip: { x: 80, y: 50 },
    })
    expect(reconcileCuticleTipWithFingerPosition({ x: 80, y: 50 }, { x: 20, y: 50 }, 'right')).toEqual({
      cuticle: { x: 80, y: 50 },
      tip: { x: 20, y: 50 },
    })
  })

  it('reconciles swapped keypoints during detection normalization', () => {
    const normalized = normalizeDetectedNail(
      nail({
        photoIndex: 0,
        finger: 'index',
        fingerPosition: 'bottom',
        cuticle: { x: 140, y: 120 },
        tip: { x: 140, y: 200 },
      }),
      1,
    )
    expect(normalized?.cuticle).toEqual({ x: 140, y: 200 })
    expect(normalized?.tip).toEqual({ x: 140, y: 120 })
  })
})

describe('zoomed crop coordinate mapping', () => {
  it('maps a full-crop box back onto the crop bounds in the original photo', () => {
    const cropBox = { ymin: 200, xmin: 100, ymax: 600, xmax: 500 }
    expect(mapZoomedCropBoxToFullImage({ ymin: 0, xmin: 0, ymax: 1000, xmax: 1000 }, cropBox)).toEqual(cropBox)
  })

  it('maps a centered crop box into the original 0-1000 photo space', () => {
    const cropBox = { ymin: 200, xmin: 100, ymax: 600, xmax: 500 }
    expect(mapZoomedCropBoxToFullImage({ ymin: 250, xmin: 250, ymax: 750, xmax: 750 }, cropBox)).toEqual({
      ymin: 300,
      xmin: 200,
      ymax: 500,
      xmax: 400,
    })
  })
})

describe('QA orientation from fingerSide and tipDirection', () => {
  it('rotates 180 when the finger is on top or the tip points down', () => {
    expect(qaOrientationRotationDegrees('top', 'unclear')).toBe(180)
    expect(qaOrientationRotationDegrees('bottom', 'down')).toBe(180)
    expect(qaOrientationRotationDegrees('unclear', 'down')).toBe(180)
  })

  it('rotates -90 when the finger is on the left or the tip points right', () => {
    expect(qaOrientationRotationDegrees('left', 'unclear')).toBe(-90)
    expect(qaOrientationRotationDegrees('bottom', 'right')).toBe(-90)
  })

  it('rotates 90 when the finger is on the right or the tip points left', () => {
    expect(qaOrientationRotationDegrees('right', 'unclear')).toBe(90)
    expect(qaOrientationRotationDegrees('bottom', 'left')).toBe(90)
  })

  it('keeps upright tiles at 0 degrees', () => {
    expect(qaOrientationRotationDegrees('bottom', 'up')).toBe(0)
    expect(qaOrientationRotationDegrees('unclear', 'unclear')).toBe(0)
  })

  it('applies tipDirection when fingerSide is unclear', () => {
    const [corrected] = applyNailQaCorrections(
      [nail({ photoIndex: 0, finger: 'index' })],
      [{ index: 0, tileContent: 'centered_nail', fingerSide: 'unclear', tipDirection: 'down', score: 0.9 }],
    )
    expect(corrected?.extraRotation).toBe(180)
  })
})

describe('sheer nail QA fallback', () => {
  it('keeps top-scoring non-fabric tiles when QA marks sheer nails as skin', async () => {
    const width = 300
    const height = 300
    const raw = Buffer.alloc(width * height * 3, 24)
    const specs: MarkerNail[] = [
      { cx: 90, cy: 150, length: 80, width: 32, angleDeg: -90 },
      { cx: 210, cy: 150, length: 80, width: 32, angleDeg: -90 },
    ]
    for (const spec of specs) paintOrientedNail(raw, width, height, spec)
    const photo = await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
    const detections = [
      detectionFromSpec(0, specs[0]!, width, height, 'thumb'),
      detectionFromSpec(0, specs[1]!, width, height, 'index'),
    ]
    const refined = await verifyAndRefineNails([photo], detections, async (_sheet, tileCount) =>
      Array.from({ length: tileCount }, (_, index) => ({
        index,
        tileContent: 'mostly_finger_or_skin' as const,
        fingerSide: 'bottom' as const,
        tipDirection: 'up' as const,
        score: 0.42 + index * 0.1,
      })),
    )
    expect(refined.length).toBeGreaterThanOrEqual(2)
    expect(refined.every((item) => item.tileContent === 'mostly_finger_or_skin')).toBe(true)
    expect(refined.map((item) => item.finger).sort()).toEqual(['index', 'thumb'])
  })
})
