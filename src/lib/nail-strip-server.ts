import { generateText, JSONParseError, NoObjectGeneratedError, Output, TypeValidationError } from 'ai'
import sharp from 'sharp'
import { z } from 'zod'
import { STRIP_BACKGROUND, STRIP_DIVIDER, stripLayout } from './nail-strip'
import type { NailStripSlice } from './nail-strip-slice'

export const NAIL_STRIP_VISION_MODEL = process.env.NAIL_STRIP_VISION_MODEL || 'google/gemini-2.5-flash'
export const NAIL_CLARITY_MIN = 0.45
export const NAIL_SELECT_MIN = 2
export const NAIL_SELECT_MAX = 5
export const NAIL_CROP_PADDING = 0.2
export const VISION_MAX_WIDTH = 1024
export const STRIP_TILE_NAIL_HEIGHT_RATIO = 0.7

export const FINGER_ORDER = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const
export type DetectedFinger = (typeof FINGER_ORDER)[number] | 'unknown'
export type DetectedHand = 'left' | 'right' | 'unknown'

export type NailPoint = { x: number; y: number }
export type NailBox = { ymin: number; xmin: number; ymax: number; xmax: number }

export type DetectedNail = {
  photoIndex: number
  box: NailBox
  cuticle: NailPoint
  tip: NailPoint
  finger: DetectedFinger
  hand: DetectedHand
  clarity: number
}

export type PreparedVisionPhoto = {
  photoIndex: number
  jpeg: Buffer
  width: number
  height: number
}

export type GeneratedNailStrip = {
  png: Buffer
  slices: NailStripSlice[]
  nails: DetectedNail[]
  width: number
  height: number
}

const fingerSchema = z.enum(['thumb', 'index', 'middle', 'ring', 'pinky', 'unknown'])
const handSchema = z.enum(['left', 'right', 'unknown'])

const detectedNailSchema = z.object({
  photoIndex: z.number(),
  box: z.object({
    ymin: z.number(),
    xmin: z.number(),
    ymax: z.number(),
    xmax: z.number(),
  }),
  cuticle: z.object({ x: z.number(), y: z.number() }),
  tip: z.object({ x: z.number(), y: z.number() }),
  finger: fingerSchema,
  hand: handSchema,
  clarity: z.number(),
})

export const nailDetectionSchema = z.object({
  nails: z.array(detectedNailSchema),
})

const VISION_PROMPT = `You are inspecting close-up photos of painted fingernails.
Detect every clearly visible painted nail plate. Return JSON only.

Coordinates are normalized 0 to 1000 on each photo, origin top-left.

For each nail:
- photoIndex: 0-based index of the photo in the order provided
- box: tight box around the nail plate itself, not the whole finger
- cuticle: center of the cuticle / nail base
- tip: center of the free edge / tip
- finger: thumb, index, middle, ring, pinky, or unknown
- hand: left, right, or unknown
- clarity: 0 to 1 quality score. Lower the score for blur, edge-on or side-profile nails, heavy occlusion, or skin-only regions.

Skip jewelry-only, fully hidden, or skin-only regions. Prefer front-facing nail plates.`

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function normalizeCoord(value: number): number {
  if (!Number.isFinite(value)) return 0
  if (value >= 0 && value <= 1.5) return clamp(value * 1000, 0, 1000)
  return clamp(value, 0, 1000)
}

export function normalizeDetectedNail(raw: DetectedNail, photoCount: number): DetectedNail | null {
  const photoIndex = Math.round(raw.photoIndex)
  if (photoIndex < 0 || photoIndex >= photoCount) return null
  const box = {
    ymin: normalizeCoord(raw.box.ymin),
    xmin: normalizeCoord(raw.box.xmin),
    ymax: normalizeCoord(raw.box.ymax),
    xmax: normalizeCoord(raw.box.xmax),
  }
  if (box.xmax - box.xmin < 4 || box.ymax - box.ymin < 4) return null
  const cuticle = { x: normalizeCoord(raw.cuticle.x), y: normalizeCoord(raw.cuticle.y) }
  const tip = { x: normalizeCoord(raw.tip.x), y: normalizeCoord(raw.tip.y) }
  if (Math.hypot(tip.x - cuticle.x, tip.y - cuticle.y) < 4) return null
  return {
    photoIndex,
    box: {
      ymin: Math.min(box.ymin, box.ymax),
      xmin: Math.min(box.xmin, box.xmax),
      ymax: Math.max(box.ymin, box.ymax),
      xmax: Math.max(box.xmin, box.xmax),
    },
    cuticle,
    tip,
    finger: raw.finger,
    hand: raw.hand,
    clarity: clamp(raw.clarity, 0, 1),
  }
}

export function cuticleTipAngle(cuticle: NailPoint, tip: NailPoint): number {
  return Math.atan2(tip.y - cuticle.y, tip.x - cuticle.x)
}

/** Radians to rotate so the tip points straight up and the cuticle sits at the bottom. */
export function uprightRotationRadians(cuticle: NailPoint, tip: NailPoint): number {
  return -cuticleTipAngle(cuticle, tip) - Math.PI / 2
}

export function uprightRotationDegrees(cuticle: NailPoint, tip: NailPoint): number {
  return (uprightRotationRadians(cuticle, tip) * 180) / Math.PI
}

export function boxIoU(a: NailBox, b: NailBox): number {
  const xmin = Math.max(a.xmin, b.xmin)
  const ymin = Math.max(a.ymin, b.ymin)
  const xmax = Math.min(a.xmax, b.xmax)
  const ymax = Math.min(a.ymax, b.ymax)
  const inter = Math.max(0, xmax - xmin) * Math.max(0, ymax - ymin)
  const areaA = Math.max(0, a.xmax - a.xmin) * Math.max(0, a.ymax - a.ymin)
  const areaB = Math.max(0, b.xmax - b.xmin) * Math.max(0, b.ymax - b.ymin)
  const union = areaA + areaB - inter
  return union <= 0 ? 0 : inter / union
}

export function dedupeOverlappingNails(nails: DetectedNail[], iouThreshold = 0.4): DetectedNail[] {
  const ranked = [...nails].sort((a, b) => b.clarity - a.clarity)
  const kept: DetectedNail[] = []
  for (const nail of ranked) {
    const overlaps = kept.some(
      (other) => other.photoIndex === nail.photoIndex && boxIoU(other.box, nail.box) >= iouThreshold,
    )
    if (!overlaps) kept.push(nail)
  }
  return kept
}

function nailCenterX(nail: DetectedNail): number {
  return (nail.box.xmin + nail.box.xmax) / 2
}

function sortLeftToRight(nails: DetectedNail[]): DetectedNail[] {
  return [...nails].sort((a, b) => {
    if (a.photoIndex !== b.photoIndex) return a.photoIndex - b.photoIndex
    return nailCenterX(a) - nailCenterX(b)
  })
}

export function selectBestNails(detections: DetectedNail[]): DetectedNail[] {
  const clear = detections.filter((nail) => nail.clarity >= NAIL_CLARITY_MIN)
  const deduped = dedupeOverlappingNails(clear)
  if (deduped.length < NAIL_SELECT_MIN) return []

  const bestByFinger = new Map<DetectedFinger, DetectedNail>()
  const unknown: DetectedNail[] = []
  for (const nail of deduped) {
    if (nail.finger === 'unknown') {
      unknown.push(nail)
      continue
    }
    const previous = bestByFinger.get(nail.finger)
    if (!previous || nail.clarity > previous.clarity) bestByFinger.set(nail.finger, nail)
  }

  const known = FINGER_ORDER.map((finger) => bestByFinger.get(finger)).filter(
    (nail): nail is DetectedNail => Boolean(nail),
  )

  if (known.length >= NAIL_SELECT_MIN) {
    const selected = [...known]
    const extras = [...unknown].sort((a, b) => b.clarity - a.clarity)
    for (const extra of extras) {
      if (selected.length >= NAIL_SELECT_MAX) break
      selected.push(extra)
    }
    return selected.slice(0, NAIL_SELECT_MAX)
  }

  const fallback = [...deduped].sort((a, b) => b.clarity - a.clarity).slice(0, NAIL_SELECT_MAX)
  if (fallback.length < NAIL_SELECT_MIN) return []
  return sortLeftToRight(fallback)
}

export async function prepareVisionJpeg(image: Buffer): Promise<{ jpeg: Buffer; width: number; height: number }> {
  const oriented = sharp(image, { failOn: 'none' }).rotate()
  const meta = await oriented.metadata()
  const width = meta.width || 0
  const height = meta.height || 0
  const jpeg = await oriented
    .resize({
      width: VISION_MAX_WIDTH,
      height: VISION_MAX_WIDTH,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer()
  const out = await sharp(jpeg).metadata()
  return { jpeg, width: out.width || width, height: out.height || height }
}

const GEMINI_GENERATE_CONTENT_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'

type VisionUserMessage = {
  role: 'user'
  content: Array<
    | { type: 'text'; text: string }
    | { type: 'file'; mediaType: 'image/jpeg'; data: Buffer }
  >
}

export function stripJsonCodeFences(text: string): string {
  const trimmed = text.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced?.[1]) return fenced[1].trim()
  return trimmed
}

export function parseNailDetectionJson(text: string): z.infer<typeof nailDetectionSchema> {
  const stripped = stripJsonCodeFences(text)
  let parsed: unknown
  try {
    parsed = JSON.parse(stripped)
  } catch {
    throw new Error('Nail detection returned invalid JSON.')
  }
  const payload = Array.isArray(parsed) ? { nails: parsed } : parsed
  const result = nailDetectionSchema.safeParse(payload)
  if (!result.success) {
    throw new Error('Nail detection returned an unexpected JSON shape.')
  }
  return result.data
}

function isVisionParseError(error: unknown): boolean {
  if (NoObjectGeneratedError.isInstance(error)) return true
  if (JSONParseError.isInstance(error)) return true
  if (TypeValidationError.isInstance(error)) return true
  if (!(error instanceof Error)) return false
  return /no object generated|invalid json|unexpected json|json parse|schema|type validation/i.test(
    `${error.name} ${error.message}`,
  )
}

function visionUserMessages(prepared: PreparedVisionPhoto[]): VisionUserMessage[] {
  return [
    {
      role: 'user',
      content: [
        { type: 'text', text: VISION_PROMPT },
        ...prepared.flatMap((photo) => [
          { type: 'text' as const, text: `Photo ${photo.photoIndex}` },
          { type: 'file' as const, mediaType: 'image/jpeg' as const, data: photo.jpeg },
        ]),
      ],
    },
  ]
}

function shouldUseDirectGemini(): boolean {
  return Boolean(process.env.GEMINI_API_KEY) && !process.env.AI_GATEWAY_API_KEY
}

function geminiModelId(): string {
  return NAIL_STRIP_VISION_MODEL.replace(/^google\//, '') || 'gemini-2.5-flash'
}

async function detectNailsWithGateway(prepared: PreparedVisionPhoto[]): Promise<DetectedNail[]> {
  const messages = visionUserMessages(prepared)
  try {
    const { output } = await generateText({
      model: NAIL_STRIP_VISION_MODEL,
      output: Output.object({
        name: 'NailPlateDetections',
        description: 'Painted nail plates detected across the provided photos.',
        schema: nailDetectionSchema,
      }),
      messages,
    })
    if (output?.nails) return output.nails
    throw new Error('No object generated: the model did not return nail detections.')
  } catch (error) {
    if (!isVisionParseError(error)) throw error
    const fallback = await generateText({
      model: NAIL_STRIP_VISION_MODEL,
      messages,
    })
    return parseNailDetectionJson(fallback.text || '').nails
  }
}

async function detectNailsWithGemini(prepared: PreparedVisionPhoto[]): Promise<DetectedNail[]> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set.')
  }

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    { text: VISION_PROMPT },
  ]
  for (const photo of prepared) {
    parts.push({ text: `Photo ${photo.photoIndex}` })
    parts.push({
      inlineData: {
        mimeType: 'image/jpeg',
        data: photo.jpeg.toString('base64'),
      },
    })
  }

  const modelId = geminiModelId()
  const url =
    modelId === 'gemini-2.5-flash'
      ? GEMINI_GENERATE_CONTENT_URL
      : `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent`

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  })

  const rawBody = await response.text()
  type GeminiGenerateContentResponse = {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    error?: { message?: string; status?: string; code?: number }
  }
  let payload: GeminiGenerateContentResponse | null = null
  try {
    payload = JSON.parse(rawBody) as GeminiGenerateContentResponse
  } catch {
    payload = null
  }

  if (!response.ok) {
    const detail = payload?.error?.message || payload?.error?.status || ''
    throw new Error(
      detail
        ? `Gemini vision request failed (${response.status}): ${detail}`
        : `Gemini vision request failed (${response.status}).`,
    )
  }

  if (!payload) {
    throw new Error('Gemini vision returned invalid JSON.')
  }

  if (payload.error?.message) {
    throw new Error(payload.error.message)
  }

  const text =
    payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('') || ''
  if (!text.trim()) {
    throw new Error('Gemini vision returned an empty response.')
  }
  return parseNailDetectionJson(text).nails
}

export async function detectNailsFromPhotos(photos: Buffer[]): Promise<DetectedNail[]> {
  if (!photos.length) return []
  const prepared: PreparedVisionPhoto[] = []
  for (let photoIndex = 0; photoIndex < photos.length; photoIndex += 1) {
    const photo = photos[photoIndex]
    if (!photo) continue
    const resized = await prepareVisionJpeg(photo)
    prepared.push({ photoIndex, ...resized })
  }
  if (!prepared.length) return []

  const rawNails = shouldUseDirectGemini()
    ? await detectNailsWithGemini(prepared)
    : await detectNailsWithGateway(prepared)

  const nails = rawNails
    .map((nail) => normalizeDetectedNail(nail, photos.length))
    .filter((nail): nail is DetectedNail => Boolean(nail))
  const selected = selectBestNails(nails)
  console.info('[detail-strip] detected', {
    photoCount: photos.length,
    rawCount: rawNails.length,
    selectedCount: selected.length,
  })
  return nails
}

function parseHexColor(hex: string): { r: number; g: number; b: number } {
  const value = hex.replace('#', '')
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  }
}

const TILE_BG = parseHexColor(STRIP_BACKGROUND)

function roundedMask(width: number, height: number, radius: number): Buffer {
  const r = Math.min(radius, width / 2, height / 2)
  return Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${width}" height="${height}" rx="${r}" ry="${r}" fill="#fff"/></svg>`,
  )
}

async function applyRoundedMask(image: Buffer, width: number, height: number, radius: number): Promise<Buffer> {
  return sharp(image)
    .ensureAlpha()
    .composite([{ input: roundedMask(width, height, radius), blend: 'dest-in' }])
    .png()
    .toBuffer()
}

function toPixel(value: number, size: number): number {
  return (normalizeCoord(value) / 1000) * size
}

export async function renderNormalizedNailTile(
  image: Buffer,
  nail: DetectedNail,
  tileWidth: number,
  tileHeight: number,
  tileRadius: number,
): Promise<Buffer> {
  const oriented = await sharp(image, { failOn: 'none' }).rotate().toBuffer()
  const meta = await sharp(oriented).metadata()
  const width = meta.width || 0
  const height = meta.height || 0
  if (!(width > 1) || !(height > 1)) {
    throw new Error('Could not read that nail photo.')
  }

  const cuticle = { x: toPixel(nail.cuticle.x, width), y: toPixel(nail.cuticle.y, height) }
  const tip = { x: toPixel(nail.tip.x, width), y: toPixel(nail.tip.y, height) }
  const box = {
    xmin: toPixel(nail.box.xmin, width),
    ymin: toPixel(nail.box.ymin, height),
    xmax: toPixel(nail.box.xmax, width),
    ymax: toPixel(nail.box.ymax, height),
  }
  const nailLength = Math.max(8, Math.hypot(tip.x - cuticle.x, tip.y - cuticle.y))
  const boxW = Math.max(8, box.xmax - box.xmin)
  const boxH = Math.max(8, box.ymax - box.ymin)
  const nailWidth = Math.max(Math.min(boxW, boxH), nailLength * 0.52)
  const pad = 1 + NAIL_CROP_PADDING * 2
  const cropW = Math.max(12, nailWidth * pad)
  const cropH = Math.max(12, nailLength * pad)
  const center = { x: (cuticle.x + tip.x) / 2, y: (cuticle.y + tip.y) / 2 }
  const extractSize = Math.ceil(Math.hypot(cropW, cropH) + 16)
  const rotation = uprightRotationDegrees(cuticle, tip)

  const srcLeft = Math.floor(center.x - extractSize / 2)
  const srcTop = Math.floor(center.y - extractSize / 2)
  const extractLeft = clamp(srcLeft, 0, Math.max(0, width - 1))
  const extractTop = clamp(srcTop, 0, Math.max(0, height - 1))
  const extractRight = clamp(srcLeft + extractSize, 1, width)
  const extractBottom = clamp(srcTop + extractSize, 1, height)
  const extractWidth = Math.max(1, extractRight - extractLeft)
  const extractHeight = Math.max(1, extractBottom - extractTop)

  const extracted = await sharp(oriented)
    .extract({
      left: Math.round(extractLeft),
      top: Math.round(extractTop),
      width: Math.round(extractWidth),
      height: Math.round(extractHeight),
    })
    .toBuffer()

  const padded = await sharp({
    create: {
      width: extractSize,
      height: extractSize,
      channels: 3,
      background: TILE_BG,
    },
  })
    .composite([
      {
        input: extracted,
        left: Math.round(extractLeft - srcLeft),
        top: Math.round(extractTop - srcTop),
      },
    ])
    .png()
    .toBuffer()

  const rotated = await sharp(padded)
    .rotate(rotation, { background: TILE_BG })
    .png()
    .toBuffer()
  const rotatedMeta = await sharp(rotated).metadata()
  const rotatedW = rotatedMeta.width || extractSize
  const rotatedH = rotatedMeta.height || extractSize

  const cropLeft = clamp(Math.round(rotatedW / 2 - cropW / 2), 0, Math.max(0, rotatedW - 1))
  const cropTop = clamp(Math.round(rotatedH / 2 - cropH / 2), 0, Math.max(0, rotatedH - 1))
  const cropWidth = Math.max(1, Math.min(Math.round(cropW), rotatedW - cropLeft))
  const cropHeight = Math.max(1, Math.min(Math.round(cropH), rotatedH - cropTop))

  const cropped = await sharp(rotated)
    .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
    .toBuffer()

  const targetNailHeight = Math.round(tileHeight * STRIP_TILE_NAIL_HEIGHT_RATIO)
  const scale = targetNailHeight / nailLength
  let outW = Math.max(1, Math.round(cropWidth * scale))
  let outH = Math.max(1, Math.round(cropHeight * scale))
  const maxW = Math.max(8, tileWidth - 18)
  const maxH = Math.max(8, tileHeight - 18)
  if (outW > maxW || outH > maxH) {
    const fit = Math.min(maxW / outW, maxH / outH)
    outW = Math.max(1, Math.round(outW * fit))
    outH = Math.max(1, Math.round(outH * fit))
  }

  const scaled = await sharp(cropped).resize(outW, outH, { fit: 'fill' }).png().toBuffer()
  const tile = await sharp({
    create: {
      width: tileWidth,
      height: tileHeight,
      channels: 4,
      background: { ...TILE_BG, alpha: 1 },
    },
  })
    .composite([
      {
        input: scaled,
        left: Math.round((tileWidth - outW) / 2),
        top: Math.round((tileHeight - outH) / 2),
      },
    ])
    .png()
    .toBuffer()

  return applyRoundedMask(tile, tileWidth, tileHeight, tileRadius)
}

export async function compositeNailStrip(
  photos: Buffer[],
  nails: DetectedNail[],
): Promise<GeneratedNailStrip> {
  if (nails.length < NAIL_SELECT_MIN) {
    throw new Error('Need at least 2 clear nail plates to build a close-up strip.')
  }
  const layout = stripLayout(nails.length)
  const tiles: sharp.OverlayOptions[] = []

  for (let index = 0; index < nails.length; index += 1) {
    const nail = nails[index]
    const slot = layout.tiles[index]
    if (!nail || !slot) continue
    const photo = photos[nail.photoIndex]
    if (!photo) continue
    const tile = await renderNormalizedNailTile(photo, nail, slot.width, slot.height, layout.tileRadius)
    tiles.push({ input: tile, left: slot.x, top: slot.y })
  }

  if (tiles.length < NAIL_SELECT_MIN) {
    throw new Error('Need at least 2 clear nail plates to build a close-up strip.')
  }

  const dividerSvg = layout.tiles
    .slice(0, -1)
    .map((slot) => {
      const x = slot.x + slot.width + layout.gap / 2
      return `<line x1="${x}" y1="${layout.padding + 10}" x2="${x}" y2="${layout.height - layout.padding - 10}" stroke="${STRIP_DIVIDER}" stroke-opacity="0.42" stroke-width="1"/>`
    })
    .join('')

  const base = await sharp({
    create: {
      width: layout.width,
      height: layout.height,
      channels: 4,
      background: { ...TILE_BG, alpha: 1 },
    },
  })
    .composite([
      ...tiles,
      {
        input: Buffer.from(
          `<svg width="${layout.width}" height="${layout.height}" xmlns="http://www.w3.org/2000/svg">${dividerSvg}</svg>`,
        ),
        left: 0,
        top: 0,
      },
    ])
    .png()
    .toBuffer()

  const png = await applyRoundedMask(base, layout.width, layout.height, layout.radius)
  const slices = layout.tiles.slice(0, tiles.length).map((tile, index) => ({
    index,
    x: tile.x / layout.width,
    y: tile.y / layout.height,
    width: tile.width / layout.width,
    height: tile.height / layout.height,
  }))

  return {
    png,
    slices,
    nails: nails.slice(0, tiles.length),
    width: layout.width,
    height: layout.height,
  }
}

export async function generateNailStripFromImages(
  photos: Buffer[],
  detections?: DetectedNail[],
): Promise<GeneratedNailStrip> {
  const found = detections ?? (await detectNailsFromPhotos(photos))
  const selected = selectBestNails(found)
  if (selected.length < NAIL_SELECT_MIN) {
    throw new Error('Could not detect clear nails. Try a sharper front-facing photo of the finished set.')
  }
  return compositeNailStrip(photos, selected)
}

export function nailStripVisionConfigured(): boolean {
  return Boolean(
    process.env.AI_GATEWAY_API_KEY ||
      process.env.VERCEL_OIDC_TOKEN ||
      process.env.VERCEL ||
      process.env.GEMINI_API_KEY,
  )
}
