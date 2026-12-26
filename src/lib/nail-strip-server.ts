import { generateText, JSONParseError, NoObjectGeneratedError, Output, TypeValidationError } from 'ai'
import sharp from 'sharp'
import { z } from 'zod'
import { STRIP_BACKGROUND, STRIP_DIVIDER, stripLayout } from './nail-strip'
import type { NailStripSlice } from './nail-strip-slice'
import {
  clampDetailStripTile,
  DETAIL_STRIP_TILE_MAX,
  DETAIL_STRIP_TILE_MIN,
  type DetailStripTile,
} from './nail-strip-tiles'

export const NAIL_STRIP_VISION_MODEL = process.env.NAIL_STRIP_VISION_MODEL || 'google/gemini-2.5-flash'
export const NAIL_STRIP_FALLBACK_VISION_MODEL =
  process.env.NAIL_STRIP_FALLBACK_VISION_MODEL || NAIL_STRIP_VISION_MODEL
export const NAIL_CLARITY_MIN = 0.45
export const NAIL_SELECT_MIN = 2
export const NAIL_SELECT_MAX = 5
export const NAIL_CENTERED_MIN = 3
export const NAIL_QA_CANDIDATE_MAX = 8
export const NAIL_DETECT_PHOTO_MAX = 4
export const NAIL_CROP_PADDING = 0.2
export const VISION_MAX_WIDTH = 1024
export const STRIP_TILE_NAIL_HEIGHT_RATIO = 0.7
export const NAIL_BOX_MAX_FRACTION = 0.45
export const NAIL_BOX_MIN_FRACTION = 0.015
export const NAIL_KEYPOINT_MAX_DIAGONAL = 0.6
export const NAIL_TILE_HEIGHT_FILL = 0.75
export const NAIL_TILE_WIDTH_FILL = 0.8
export const NAIL_ELONGATED_ASPECT = 2.4
export const NAIL_TILE_VIGNETTE_CLEAR = 0.58
export const NAIL_TILE_VIGNETTE_OPACITY = 0.45
export const NAIL_ZOOM_CROP_PADDING = 0.25
export const NAIL_ZOOM_SMALL_BOX = 120
export const NAIL_ZOOM_HUGE_BOX_HEIGHT = 260

export const FINGER_ORDER = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const
export type DetectedFinger = (typeof FINGER_ORDER)[number] | 'unknown'
export type DetectedHand = 'left' | 'right' | 'unknown'
export type DetectedFingerPosition = 'bottom' | 'top' | 'left' | 'right'
export type NailQaTileContent = 'centered_nail' | 'clipped_nail' | 'mostly_finger_or_skin' | 'background_or_fabric'
export type NailQaFingerSide = 'bottom' | 'top' | 'left' | 'right' | 'unclear'
export type NailQaTipDirection = 'up' | 'down' | 'left' | 'right' | 'unclear'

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
  fingerPosition?: DetectedFingerPosition
  extraRotation?: number
  qaScore?: number
  tileContent?: NailQaTileContent
}

export type NailQaTile = {
  index: number
  tileContent: NailQaTileContent
  fingerSide: NailQaFingerSide
  tipDirection?: NailQaTipDirection
  score: number
}

export type NailStripGenerateDeps = {
  detect?: (photos: Buffer[], model: string) => Promise<DetectedNail[]>
  inspect?: NailQaInspector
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
  tiles?: DetailStripTile[]
  width: number
  height: number
}

export type DetailStripPhotoRef = {
  photoIndex: number
  photoId: number | null
}

export type NailQaInspector = (contactSheet: Buffer, tileCount: number) => Promise<NailQaTile[]>

const fingerSchema = z.enum(['thumb', 'index', 'middle', 'ring', 'pinky', 'unknown'])
const handSchema = z.enum(['left', 'right', 'unknown'])
const fingerPositionSchema = z.enum(['bottom', 'top', 'left', 'right'])
const tileContentSchema = z.enum(['centered_nail', 'clipped_nail', 'mostly_finger_or_skin', 'background_or_fabric'])
const fingerSideSchema = z.enum(['bottom', 'top', 'left', 'right', 'unclear'])
const tipDirectionSchema = z.enum(['up', 'down', 'left', 'right', 'unclear'])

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
  fingerPosition: fingerPositionSchema.optional(),
})

export const nailDetectionSchema = z.object({
  nails: z.array(detectedNailSchema),
})

export const nailsRegionSchema = z.object({
  nailsRegion: z.union([
    z.array(z.number()).min(4),
    z.object({
      ymin: z.number(),
      xmin: z.number(),
      ymax: z.number(),
      xmax: z.number(),
    }),
  ]),
})

const nailQaTileSchema = z.object({
  index: z.number(),
  tileContent: tileContentSchema,
  fingerSide: fingerSideSchema,
  tipDirection: tipDirectionSchema.optional(),
  score: z.number(),
})

export const nailQaSchema = z.object({
  tiles: z.array(nailQaTileSchema),
})

const VISION_PROMPT = `You are inspecting one close-up photo of painted fingernails.
Detect ONLY the glossy painted nail plate itself: the colored or patterned nail tip. Return JSON only.

Use Gemini native bounding boxes in 0-1000 normalized coordinates, origin top-left:
box_2d: [ymin, xmin, ymax, xmax]
Each box must tightly frame ONLY the painted nail plate. Never include the bare finger shaft, knuckle, jewelry, or patterned clothing or fabric such as stripes or polka dots on a sweater.

Sheer, clear, milky, pale pink, or glossy nude manicures ARE real painted nails. Detect them as painted nail plates. Do not skip them as bare skin.

For each nail also return:
- cuticle: {x, y} on the cuticle edge of that same nail plate, 0-1000
- tip: {x, y} on the free-edge / tip of that same nail plate, 0-1000
- finger: thumb, index, middle, ring, pinky, or unknown
- hand: left, right, or unknown
- fingerPosition: bottom, top, left, or right. This is the side of the nail plate that the finger or knuckle attaches to in the original photo.
- clarity: 0 to 1 quality score. Lower the score for blur, edge-on or side-profile nails, heavy occlusion, or skin-only regions.

If a nail has text, letters, or a French tip, the French tip or free edge is the tip and the cuticle skin fold is the cuticle.

Skip jewelry-only, fully hidden, fabric, clothing, knuckle, finger-shaft, and background regions. Prefer front-facing painted nail plates. Only treat a region as skin-only when no glossy nail plate is visible.`

const ZOOM_VISION_PROMPT = `${VISION_PROMPT}

This image is a zoomed crop of the painted fingernail cluster. Return tight nail-plate-only boxes. Never box the full finger shaft.`

const NAILS_REGION_PROMPT = `You are inspecting one photo that may contain painted fingernails.
Return JSON only with one bounding box framing the cluster of painted fingernails.
Use Gemini native bounding boxes in 0-1000 normalized coordinates, origin top-left:
nailsRegion: [ymin, xmin, ymax, xmax]
Include every visible painted nail plate, including sheer, clear, milky, pale pink, or glossy nude manicures.
Keep the box tight around the nails and nearby fingers. Exclude sweaters, bottles, tables, and unrelated background.`

const QA_PROMPT = `You are inspecting a labeled contact sheet of candidate close-up nail tiles.
Each tile is numbered 0, 1, 2, ... with a white badge at the top-left of the tile.
Return JSON only with a tiles array. Include one entry for every numbered tile.

For every tile index return:
- index: the tile number
- tileContent: one of centered_nail, clipped_nail, mostly_finger_or_skin, background_or_fabric
  centered_nail: a painted fingernail plate is clearly visible and well-framed in the tile.
  clipped_nail: a painted fingernail is present, but mostly cut off at the edge.
  mostly_finger_or_skin: shows mostly bare finger shaft, knuckle, or hand skin with no glossy nail plate visible.
  background_or_fabric: shows clothing, sweater, table, floor, mat, or background with no real fingernail.
  A tile showing mostly empty floor, sweater, or background with only a tiny sliver of nail at the corner MUST be classified as background_or_fabric.
  Sheer, clear, milky, pale pink, or glossy nude manicures ARE real painted nails. Label them centered_nail or clipped_nail, NEVER mostly_finger_or_skin.
  Only use mostly_finger_or_skin when there is no glossy nail plate visible, such as a bare knuckle, finger shaft, or palm.
- fingerSide: bottom, top, left, right, or unclear. This is physically where the finger or knuckle extends from the nail inside THAT rendered tile.
  In two-hand photos, one hand may point up while the other points down, so judge fingerSide and tipDirection for EACH numbered tile independently.
  bottom: finger extends downward toward the BOTTOM edge of the tile, nail tip points UP.
  top: finger extends upward toward the TOP edge of the tile, nail tip points DOWN.
  left: finger extends toward the LEFT edge, nail tip points RIGHT.
  right: finger extends toward the RIGHT edge, nail tip points LEFT.
  unclear: the finger attachment side cannot be determined.
- tipDirection: up, down, left, right, or unclear. This is the edge of THAT rendered tile that the rounded free edge or tip of the nail points toward.
  Judge tipDirection independently for each numbered tile. Do not copy the direction from a neighboring tile or assume every nail in the sheet points the same way.
  up: the free edge points toward the TOP of the tile.
  down: the free edge points toward the BOTTOM of the tile.
  left: the free edge points toward the LEFT of the tile.
  right: the free edge points toward the RIGHT of the tile.
  unclear: the tip direction cannot be determined.
- score: 0 to 1 visual quality score for inclusion in a portfolio close-up strip.`

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function normalizeCoord(value: number): number {
  if (!Number.isFinite(value)) return 0
  if (value >= 0 && value <= 1.5) return clamp(value * 1000, 0, 1000)
  return clamp(value, 0, 1000)
}

export function boxCenter(box: NailBox): NailPoint {
  return {
    x: (box.xmin + box.xmax) / 2,
    y: (box.ymin + box.ymax) / 2,
  }
}

export function boxDiagonal(box: NailBox): number {
  return Math.hypot(box.xmax - box.xmin, box.ymax - box.ymin)
}

export function clampPointToBox(point: NailPoint, box: NailBox): NailPoint {
  return {
    x: clamp(point.x, box.xmin, box.xmax),
    y: clamp(point.y, box.ymin, box.ymax),
  }
}

export function constrainNailKeypoint(point: NailPoint, box: NailBox): NailPoint {
  const center = boxCenter(box)
  const maxDistance = boxDiagonal(box) * NAIL_KEYPOINT_MAX_DIAGONAL
  if (Math.hypot(point.x - center.x, point.y - center.y) <= maxDistance) {
    return point
  }
  return clampPointToBox(point, box)
}

function orderedBox(box: NailBox): NailBox {
  return {
    ymin: Math.min(box.ymin, box.ymax),
    xmin: Math.min(box.xmin, box.xmax),
    ymax: Math.max(box.ymin, box.ymax),
    xmax: Math.max(box.xmin, box.xmax),
  }
}

export function isReasonableNailBox(box: NailBox): boolean {
  const width = box.xmax - box.xmin
  const height = box.ymax - box.ymin
  const maxSpan = NAIL_BOX_MAX_FRACTION * 1000
  const minSpan = NAIL_BOX_MIN_FRACTION * 1000
  if (width > maxSpan || height > maxSpan) return false
  if (width < minSpan || height < minSpan) return false
  return true
}

function fallbackAxisPoints(box: NailBox): { cuticle: NailPoint; tip: NailPoint } {
  const center = boxCenter(box)
  if (box.ymax - box.ymin >= box.xmax - box.xmin) {
    return {
      cuticle: { x: center.x, y: box.ymax },
      tip: { x: center.x, y: box.ymin },
    }
  }
  return {
    cuticle: { x: box.xmin, y: center.y },
    tip: { x: box.xmax, y: center.y },
  }
}

export function reconcileCuticleTipWithFingerPosition(
  cuticle: NailPoint,
  tip: NailPoint,
  fingerPosition?: DetectedFingerPosition,
): { cuticle: NailPoint; tip: NailPoint } {
  if (!fingerPosition) return { cuticle, tip }
  const shouldSwap =
    (fingerPosition === 'bottom' && cuticle.y < tip.y) ||
    (fingerPosition === 'top' && cuticle.y > tip.y) ||
    (fingerPosition === 'left' && cuticle.x > tip.x) ||
    (fingerPosition === 'right' && cuticle.x < tip.x)
  return shouldSwap ? { cuticle: tip, tip: cuticle } : { cuticle, tip }
}

export function unionDetectedNailBoxes(nails: DetectedNail[]): NailBox | null {
  if (!nails.length) return null
  return {
    ymin: Math.min(...nails.map((nail) => nail.box.ymin)),
    xmin: Math.min(...nails.map((nail) => nail.box.xmin)),
    ymax: Math.max(...nails.map((nail) => nail.box.ymax)),
    xmax: Math.max(...nails.map((nail) => nail.box.xmax)),
  }
}

export function padNormalizedBox(box: NailBox, padding = NAIL_ZOOM_CROP_PADDING): NailBox {
  const width = Math.max(1, box.xmax - box.xmin)
  const height = Math.max(1, box.ymax - box.ymin)
  return {
    ymin: clamp(box.ymin - height * padding, 0, 1000),
    xmin: clamp(box.xmin - width * padding, 0, 1000),
    ymax: clamp(box.ymax + height * padding, 0, 1000),
    xmax: clamp(box.xmax + width * padding, 0, 1000),
  }
}

export function mapZoomedCropPointToFullImage(point: NailPoint, cropBox: NailBox): NailPoint {
  const cropWidth = Math.max(1, cropBox.xmax - cropBox.xmin)
  const cropHeight = Math.max(1, cropBox.ymax - cropBox.ymin)
  return {
    x: cropBox.xmin + (normalizeCoord(point.x) / 1000) * cropWidth,
    y: cropBox.ymin + (normalizeCoord(point.y) / 1000) * cropHeight,
  }
}

export function mapZoomedCropBoxToFullImage(box: NailBox, cropBox: NailBox): NailBox {
  const topLeft = mapZoomedCropPointToFullImage({ x: box.xmin, y: box.ymin }, cropBox)
  const bottomRight = mapZoomedCropPointToFullImage({ x: box.xmax, y: box.ymax }, cropBox)
  return {
    ymin: topLeft.y,
    xmin: topLeft.x,
    ymax: bottomRight.y,
    xmax: bottomRight.x,
  }
}

export function mapZoomedCropNailToFullImage(nail: DetectedNail, cropBox: NailBox): DetectedNail {
  return {
    ...nail,
    box: mapZoomedCropBoxToFullImage(nail.box, cropBox),
    cuticle: mapZoomedCropPointToFullImage(nail.cuticle, cropBox),
    tip: mapZoomedCropPointToFullImage(nail.tip, cropBox),
  }
}

export function nailBoxesNeedZoomRefinement(nails: DetectedNail[]): boolean {
  if (!nails.length) return true
  const byPhoto = new Map<number, DetectedNail[]>()
  for (const nail of nails) {
    const list = byPhoto.get(nail.photoIndex) || []
    list.push(nail)
    byPhoto.set(nail.photoIndex, list)
  }
  for (const photoNails of byPhoto.values()) {
    const avgWidth =
      photoNails.reduce((sum, nail) => sum + (nail.box.xmax - nail.box.xmin), 0) / photoNails.length
    const avgHeight =
      photoNails.reduce((sum, nail) => sum + (nail.box.ymax - nail.box.ymin), 0) / photoNails.length
    if (avgWidth < NAIL_ZOOM_SMALL_BOX || avgHeight < NAIL_ZOOM_SMALL_BOX) return true
    if (photoNails.some((nail) => nail.box.ymax - nail.box.ymin > NAIL_ZOOM_HUGE_BOX_HEIGHT)) return true
  }
  return false
}

export function shouldRunZoomedCropRefinement(qaNails: DetectedNail[], rawDetections: DetectedNail[]): boolean {
  return shouldEscalateNailStripPass(qaNails) || nailBoxesNeedZoomRefinement(rawDetections)
}

export function normalizeDetectedNail(raw: DetectedNail, photoCount: number): DetectedNail | null {
  const photoIndex = Math.round(raw.photoIndex)
  if (photoIndex < 0 || photoIndex >= photoCount) return null
  const box = orderedBox({
    ymin: normalizeCoord(raw.box.ymin),
    xmin: normalizeCoord(raw.box.xmin),
    ymax: normalizeCoord(raw.box.ymax),
    xmax: normalizeCoord(raw.box.xmax),
  })
  if (!isReasonableNailBox(box)) return null

  let cuticle = constrainNailKeypoint(
    { x: normalizeCoord(raw.cuticle.x), y: normalizeCoord(raw.cuticle.y) },
    box,
  )
  let tip = constrainNailKeypoint(
    { x: normalizeCoord(raw.tip.x), y: normalizeCoord(raw.tip.y) },
    box,
  )
  if (Math.hypot(tip.x - cuticle.x, tip.y - cuticle.y) < 4) {
    const fallback = fallbackAxisPoints(box)
    cuticle = fallback.cuticle
    tip = fallback.tip
  }
  const reconciled = reconcileCuticleTipWithFingerPosition(cuticle, tip, raw.fingerPosition)
  cuticle = reconciled.cuticle
  tip = reconciled.tip
  return {
    photoIndex,
    box,
    cuticle,
    tip,
    finger: raw.finger,
    hand: raw.hand,
    clarity: clamp(raw.clarity, 0, 1),
    fingerPosition: raw.fingerPosition,
    extraRotation: raw.extraRotation,
    qaScore: raw.qaScore,
    tileContent: raw.tileContent,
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

export function qaOrientationRotationDegrees(
  fingerSide: NailQaFingerSide,
  tipDirection: NailQaTipDirection = 'unclear',
): number {
  if (fingerSide === 'top' || tipDirection === 'down') return 180
  if (fingerSide === 'left' || tipDirection === 'right') return -90
  if (fingerSide === 'right' || tipDirection === 'left') return 90
  return 0
}

export function qaFingerSideRotationDegrees(fingerSide: NailQaFingerSide): number {
  return qaOrientationRotationDegrees(fingerSide, 'unclear')
}

export function isRejectedNailQaContent(tileContent: NailQaTileContent): boolean {
  return tileContent === 'background_or_fabric' || tileContent === 'mostly_finger_or_skin'
}

export function isUsableNailQaContent(tileContent: NailQaTileContent | undefined): boolean {
  return tileContent === 'centered_nail' || tileContent === 'clipped_nail'
}

export function countCenteredNailTiles(nails: DetectedNail[]): number {
  return nails.filter((nail) => nail.tileContent === 'centered_nail').length
}

export function averageNailQaScore(nails: DetectedNail[]): number {
  if (!nails.length) return 0
  return nails.reduce((sum, nail) => sum + (nail.qaScore ?? nail.clarity), 0) / nails.length
}

export function shouldEscalateNailStripPass(nails: DetectedNail[]): boolean {
  const usableCount = nails.filter((nail) => isUsableNailQaContent(nail.tileContent) || !nail.tileContent).length
  return countCenteredNailTiles(nails) < NAIL_CENTERED_MIN || usableCount < NAIL_SELECT_MIN
}

export function pickBetterNailStripPass(primary: DetectedNail[], fallback: DetectedNail[]): DetectedNail[] {
  const primaryCentered = countCenteredNailTiles(primary)
  const fallbackCentered = countCenteredNailTiles(fallback)
  if (fallbackCentered !== primaryCentered) {
    return fallbackCentered > primaryCentered ? fallback : primary
  }
  return averageNailQaScore(fallback) > averageNailQaScore(primary) ? fallback : primary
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

function sortByFingerOrder(nails: DetectedNail[]): DetectedNail[] {
  return [...nails].sort((a, b) => {
    const aIndex = FINGER_ORDER.indexOf(a.finger as (typeof FINGER_ORDER)[number])
    const bIndex = FINGER_ORDER.indexOf(b.finger as (typeof FINGER_ORDER)[number])
    const aRank = aIndex === -1 ? FINGER_ORDER.length : aIndex
    const bRank = bIndex === -1 ? FINGER_ORDER.length : bIndex
    if (aRank !== bRank) return aRank - bRank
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

export function selectNailQaCandidates(detections: DetectedNail[]): DetectedNail[] {
  const clear = detections.filter((nail) => nail.clarity >= NAIL_CLARITY_MIN)
  const deduped = dedupeOverlappingNails(clear)
  if (deduped.length < NAIL_SELECT_MIN) return []

  const bestByFinger = new Map<DetectedFinger, DetectedNail>()
  const extras: DetectedNail[] = []
  for (const nail of [...deduped].sort((a, b) => b.clarity - a.clarity)) {
    if (nail.finger === 'unknown') {
      extras.push(nail)
      continue
    }
    if (!bestByFinger.has(nail.finger)) bestByFinger.set(nail.finger, nail)
    else extras.push(nail)
  }

  const selected = [
    ...FINGER_ORDER.map((finger) => bestByFinger.get(finger)).filter((nail): nail is DetectedNail => Boolean(nail)),
    ...extras,
  ]
  return selected.slice(0, NAIL_QA_CANDIDATE_MAX)
}

export function applyNailQaCorrections(candidates: DetectedNail[], qaTiles: NailQaTile[]): DetectedNail[] {
  const byIndex = new Map(qaTiles.map((tile) => [Math.round(tile.index), tile]))
  const kept: DetectedNail[] = []
  candidates.forEach((nail, index) => {
    const qa = byIndex.get(index)
    if (!qa) {
      kept.push(nail)
      return
    }
    if (isRejectedNailQaContent(qa.tileContent)) return
    kept.push({
      ...nail,
      extraRotation:
        (nail.extraRotation || 0) + qaOrientationRotationDegrees(qa.fingerSide, qa.tipDirection ?? 'unclear'),
      qaScore: clamp(qa.score, 0, 1),
      tileContent: qa.tileContent,
    })
  })
  return kept
}

export function recoverNonFabricNailQaTiles(candidates: DetectedNail[], qaTiles: NailQaTile[]): DetectedNail[] {
  const byIndex = new Map(qaTiles.map((tile) => [Math.round(tile.index), tile]))
  const recovered: DetectedNail[] = []
  candidates.forEach((nail, index) => {
    const qa = byIndex.get(index)
    if (qa?.tileContent === 'background_or_fabric') return
    recovered.push({
      ...nail,
      extraRotation:
        (nail.extraRotation || 0) +
        (qa ? qaOrientationRotationDegrees(qa.fingerSide, qa.tipDirection ?? 'unclear') : 0),
      qaScore: qa ? clamp(qa.score, 0, 1) : nail.qaScore,
      tileContent: qa?.tileContent ?? nail.tileContent,
    })
  })
  return recovered.sort((a, b) => (b.qaScore ?? b.clarity) - (a.qaScore ?? a.clarity))
}

function nailQaRank(nail: DetectedNail): number {
  if (nail.tileContent === 'centered_nail') return 2
  if (nail.tileContent === 'clipped_nail') return 1
  return 0
}

export function selectQaRefinedNails(nails: DetectedNail[]): DetectedNail[] {
  if (nails.length < NAIL_SELECT_MIN) return []
  const ranked = [...nails].sort((a, b) => {
    const rankDelta = nailQaRank(b) - nailQaRank(a)
    if (rankDelta !== 0) return rankDelta
    return (b.qaScore ?? b.clarity) - (a.qaScore ?? a.clarity)
  })
  const picked: DetectedNail[] = []
  const usedFingers = new Set<DetectedFinger>()

  for (const nail of ranked) {
    if (picked.length >= NAIL_SELECT_MAX) break
    if (nail.finger !== 'unknown' && usedFingers.has(nail.finger)) continue
    picked.push(nail)
    if (nail.finger !== 'unknown') usedFingers.add(nail.finger)
  }

  for (const nail of ranked) {
    if (picked.length >= NAIL_SELECT_MAX) break
    if (picked.includes(nail)) continue
    picked.push(nail)
  }

  if (picked.length < NAIL_SELECT_MIN) return []
  return sortByFingerOrder(picked)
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

export async function photoSharpnessScore(image: Buffer): Promise<number> {
  const { data, info } = await sharp(image, { failOn: 'none' })
    .rotate()
    .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const width = info.width
  const height = info.height
  if (width < 3 || height < 3) return 0
  let sum = 0
  let sumSq = 0
  let count = 0
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x
      const lap = -4 * (data[i] || 0) + (data[i - 1] || 0) + (data[i + 1] || 0) + (data[i - width] || 0) + (data[i + width] || 0)
      sum += lap
      sumSq += lap * lap
      count += 1
    }
  }
  if (!count) return 0
  const mean = sum / count
  return sumSq / count - mean * mean
}

export async function pickSharpestPhotoIndexes(photos: Buffer[], limit = NAIL_DETECT_PHOTO_MAX): Promise<number[]> {
  const scored = await Promise.all(
    photos.map(async (photo, photoIndex) => {
      if (!photo) return { photoIndex, score: -1 }
      try {
        return { photoIndex, score: await photoSharpnessScore(photo) }
      } catch {
        return { photoIndex, score: 0 }
      }
    }),
  )
  return scored
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score || a.photoIndex - b.photoIndex)
    .slice(0, Math.max(1, limit))
    .map((item) => item.photoIndex)
    .sort((a, b) => a - b)
}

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

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asPoint(value: unknown): NailPoint | null {
  const record = asRecord(value)
  if (!record) return null
  const x = asNumber(record.x)
  const y = asNumber(record.y)
  if (x == null || y == null) return null
  return { x, y }
}

function asFinger(value: unknown): DetectedFinger {
  return fingerSchema.safeParse(value).success ? (value as DetectedFinger) : 'unknown'
}

function asHand(value: unknown): DetectedHand {
  return handSchema.safeParse(value).success ? (value as DetectedHand) : 'unknown'
}

function asNormalizedToken(value: unknown): string | null {
  if (typeof value !== 'string') return null
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_')
}

function asFingerPosition(value: unknown): DetectedFingerPosition | undefined {
  const normalized = asNormalizedToken(value)
  return fingerPositionSchema.safeParse(normalized).success ? (normalized as DetectedFingerPosition) : undefined
}

function asTileContent(value: unknown): NailQaTileContent | null {
  const normalized = asNormalizedToken(value)
  return tileContentSchema.safeParse(normalized).success ? (normalized as NailQaTileContent) : null
}

function asFingerSide(value: unknown): NailQaFingerSide | null {
  const normalized = asNormalizedToken(value)
  return fingerSideSchema.safeParse(normalized).success ? (normalized as NailQaFingerSide) : null
}

function asTipDirection(value: unknown): NailQaTipDirection {
  const normalized = asNormalizedToken(value)
  return tipDirectionSchema.safeParse(normalized).success ? (normalized as NailQaTipDirection) : 'unclear'
}

export function coerceDetectedNail(raw: unknown, fallbackPhotoIndex = 0): DetectedNail | null {
  const record = asRecord(raw)
  if (!record) return null

  let box: NailBox | null = null
  const boxRecord = asRecord(record.box)
  if (boxRecord) {
    const ymin = asNumber(boxRecord.ymin)
    const xmin = asNumber(boxRecord.xmin)
    const ymax = asNumber(boxRecord.ymax)
    const xmax = asNumber(boxRecord.xmax)
    if (ymin != null && xmin != null && ymax != null && xmax != null) {
      box = { ymin, xmin, ymax, xmax }
    }
  }
  if (!box && Array.isArray(record.box_2d) && record.box_2d.length >= 4) {
    const ymin = asNumber(record.box_2d[0])
    const xmin = asNumber(record.box_2d[1])
    const ymax = asNumber(record.box_2d[2])
    const xmax = asNumber(record.box_2d[3])
    if (ymin != null && xmin != null && ymax != null && xmax != null) {
      box = { ymin, xmin, ymax, xmax }
    }
  }
  if (!box) {
    const ymin = asNumber(record.ymin)
    const xmin = asNumber(record.xmin)
    const ymax = asNumber(record.ymax)
    const xmax = asNumber(record.xmax)
    if (ymin != null && xmin != null && ymax != null && xmax != null) {
      box = { ymin, xmin, ymax, xmax }
    }
  }
  const cuticle = asPoint(record.cuticle)
  const tip = asPoint(record.tip)
  if (!box || !cuticle || !tip) return null

  return {
    photoIndex: asNumber(record.photoIndex) ?? fallbackPhotoIndex,
    box,
    cuticle,
    tip,
    finger: asFinger(record.finger),
    hand: asHand(record.hand),
    clarity: asNumber(record.clarity) ?? 0.7,
    fingerPosition: asFingerPosition(record.fingerPosition),
  }
}

export function parseNailDetectionJson(text: string, fallbackPhotoIndex = 0): z.infer<typeof nailDetectionSchema> {
  const stripped = stripJsonCodeFences(text)
  let parsed: unknown
  try {
    parsed = JSON.parse(stripped)
  } catch {
    throw new Error('Nail detection returned invalid JSON.')
  }
  const payload = Array.isArray(parsed) ? { nails: parsed } : parsed
  const record = asRecord(payload)
  const rawNails = Array.isArray(record?.nails) ? record.nails : Array.isArray(parsed) ? parsed : null
  if (!rawNails) {
    throw new Error('Nail detection returned an unexpected JSON shape.')
  }
  const nails = rawNails
    .map((item) => coerceDetectedNail(item, fallbackPhotoIndex))
    .filter((nail): nail is DetectedNail => Boolean(nail))
  if (!nails.length && rawNails.length) {
    throw new Error('Nail detection returned an unexpected JSON shape.')
  }
  return { nails }
}

export function parseNailQaJson(text: string): NailQaTile[] {
  const stripped = stripJsonCodeFences(text)
  let parsed: unknown
  try {
    parsed = JSON.parse(stripped)
  } catch {
    throw new Error('Nail QA returned invalid JSON.')
  }
  const payload = Array.isArray(parsed) ? { tiles: parsed } : parsed
  const record = asRecord(payload)
  const rawTiles = Array.isArray(record?.tiles) ? record.tiles : Array.isArray(parsed) ? parsed : null
  if (!rawTiles) {
    throw new Error('Nail QA returned an unexpected JSON shape.')
  }
  const tiles: NailQaTile[] = []
  for (const item of rawTiles) {
    const tile = asRecord(item)
    if (!tile) continue
    const index = asNumber(tile.index)
    const tileContent = asTileContent(tile.tileContent)
    const fingerSide = asFingerSide(tile.fingerSide)
    const score = asNumber(tile.score)
    if (index == null || !tileContent || !fingerSide || score == null) continue
    tiles.push({
      index: Math.round(index),
      tileContent,
      fingerSide,
      tipDirection: asTipDirection(tile.tipDirection),
      score: clamp(score, 0, 1),
    })
  }
  if (!tiles.length) {
    throw new Error('Nail QA returned an unexpected JSON shape.')
  }
  return tiles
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

function visionUserMessages(prompt: string, jpeg: Buffer, label: string): VisionUserMessage[] {
  return [
    {
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        { type: 'text', text: label },
        { type: 'file', mediaType: 'image/jpeg', data: jpeg },
      ],
    },
  ]
}

function shouldUseDirectGemini(): boolean {
  return Boolean(process.env.GEMINI_API_KEY) && !process.env.AI_GATEWAY_API_KEY
}

function geminiModelId(model: string): string {
  return model.replace(/^google\//, '') || 'gemini-2.5-flash'
}

async function generateVisionTextWithGateway(
  prompt: string,
  jpeg: Buffer,
  label: string,
  schema: z.ZodTypeAny,
  name: string,
  description: string,
  model: string,
): Promise<{ output: unknown; text: string }> {
  const messages = visionUserMessages(prompt, jpeg, label)
  try {
    const { output, text } = await generateText({
      model,
      output: Output.object({
        name,
        description,
        schema,
      }),
      messages,
    })
    return { output, text: text || '' }
  } catch (error) {
    if (!isVisionParseError(error)) throw error
    const fallback = await generateText({
      model,
      messages,
    })
    return { output: null, text: fallback.text || '' }
  }
}

async function generateVisionTextWithGemini(
  prompt: string,
  jpeg: Buffer,
  label: string,
  model: string,
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set.')
  }

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    { text: prompt },
    { text: label },
    {
      inlineData: {
        mimeType: 'image/jpeg',
        data: jpeg.toString('base64'),
      },
    },
  ]

  const modelId = geminiModelId(model)
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent`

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
  return text
}

async function runVisionJson(
  prompt: string,
  jpeg: Buffer,
  label: string,
  schema: z.ZodTypeAny,
  name: string,
  description: string,
  model: string,
): Promise<{ output: unknown; text: string }> {
  if (shouldUseDirectGemini()) {
    return { output: null, text: await generateVisionTextWithGemini(prompt, jpeg, label, model) }
  }
  return generateVisionTextWithGateway(prompt, jpeg, label, schema, name, description, model)
}

async function detectNailsInVisionJpeg(
  jpeg: Buffer,
  photoIndex: number,
  model: string,
  prompt: string,
): Promise<DetectedNail[]> {
  const result = await runVisionJson(
    prompt,
    jpeg,
    'Photo 0',
    nailDetectionSchema,
    'NailPlateDetections',
    'Painted nail plates detected in one photo using box_2d [ymin, xmin, ymax, xmax].',
    model,
  )

  let rawNails: DetectedNail[] = []
  const outputRecord = asRecord(result.output)
  if (Array.isArray(outputRecord?.nails)) {
    rawNails = outputRecord.nails
      .map((item) => coerceDetectedNail(item, 0))
      .filter((nail): nail is DetectedNail => Boolean(nail))
  }
  if (!rawNails.length) {
    rawNails = parseNailDetectionJson(result.text, 0).nails
  }

  return rawNails
    .map((nail) => normalizeDetectedNail({ ...nail, photoIndex }, photoIndex + 1))
    .filter((nail): nail is DetectedNail => Boolean(nail))
}

export async function detectNailsInSinglePhoto(
  photo: Buffer,
  photoIndex: number,
  model = NAIL_STRIP_VISION_MODEL,
): Promise<DetectedNail[]> {
  const prepared = await prepareVisionJpeg(photo)
  return detectNailsInVisionJpeg(prepared.jpeg, photoIndex, model, VISION_PROMPT)
}

function asNailBox(value: unknown): NailBox | null {
  if (Array.isArray(value) && value.length >= 4) {
    const ymin = asNumber(value[0])
    const xmin = asNumber(value[1])
    const ymax = asNumber(value[2])
    const xmax = asNumber(value[3])
    if (ymin != null && xmin != null && ymax != null && xmax != null) {
      return {
        ymin: normalizeCoord(ymin),
        xmin: normalizeCoord(xmin),
        ymax: normalizeCoord(ymax),
        xmax: normalizeCoord(xmax),
      }
    }
  }
  const record = asRecord(value)
  if (!record) return null
  const ymin = asNumber(record.ymin)
  const xmin = asNumber(record.xmin)
  const ymax = asNumber(record.ymax)
  const xmax = asNumber(record.xmax)
  if (ymin == null || xmin == null || ymax == null || xmax == null) return null
  return {
    ymin: normalizeCoord(ymin),
    xmin: normalizeCoord(xmin),
    ymax: normalizeCoord(ymax),
    xmax: normalizeCoord(xmax),
  }
}

export function parseNailsRegionJson(text: string): NailBox {
  const stripped = stripJsonCodeFences(text)
  let parsed: unknown
  try {
    parsed = JSON.parse(stripped)
  } catch {
    throw new Error('Nail region detection returned invalid JSON.')
  }
  const record = asRecord(parsed)
  const box = asNailBox(record?.nailsRegion ?? parsed)
  if (!box) {
    throw new Error('Nail region detection returned an unexpected JSON shape.')
  }
  return {
    ymin: Math.min(box.ymin, box.ymax),
    xmin: Math.min(box.xmin, box.xmax),
    ymax: Math.max(box.ymin, box.ymax),
    xmax: Math.max(box.xmin, box.xmax),
  }
}

async function detectNailsRegionBox(photo: Buffer, model: string): Promise<NailBox | null> {
  const prepared = await prepareVisionJpeg(photo)
  const result = await runVisionJson(
    NAILS_REGION_PROMPT,
    prepared.jpeg,
    'Photo 0',
    nailsRegionSchema,
    'NailsRegion',
    'Single bounding box framing the cluster of painted fingernails.',
    model,
  )
  const outputRecord = asRecord(result.output)
  const fromOutput = asNailBox(outputRecord?.nailsRegion)
  if (fromOutput) {
    return {
      ymin: Math.min(fromOutput.ymin, fromOutput.ymax),
      xmin: Math.min(fromOutput.xmin, fromOutput.xmax),
      ymax: Math.max(fromOutput.ymin, fromOutput.ymax),
      xmax: Math.max(fromOutput.xmin, fromOutput.xmax),
    }
  }
  try {
    return parseNailsRegionJson(result.text)
  } catch {
    return null
  }
}

export async function cropOrientedPhotoToNormalizedBox(
  photo: Buffer,
  box: NailBox,
): Promise<{ crop: Buffer; cropBox: NailBox }> {
  const oriented = await sharp(photo, { failOn: 'none' }).rotate().toBuffer()
  const meta = await sharp(oriented).metadata()
  const width = meta.width || 0
  const height = meta.height || 0
  if (!(width > 1) || !(height > 1)) {
    throw new Error('Could not read that nail photo.')
  }
  const left = clamp(Math.floor((box.xmin / 1000) * width), 0, width - 1)
  const top = clamp(Math.floor((box.ymin / 1000) * height), 0, height - 1)
  const right = clamp(Math.ceil((box.xmax / 1000) * width), left + 1, width)
  const bottom = clamp(Math.ceil((box.ymax / 1000) * height), top + 1, height)
  const crop = await sharp(oriented)
    .extract({
      left,
      top,
      width: right - left,
      height: bottom - top,
    })
    .toBuffer()
  return {
    crop,
    cropBox: {
      xmin: (left / width) * 1000,
      ymin: (top / height) * 1000,
      xmax: (right / width) * 1000,
      ymax: (bottom / height) * 1000,
    },
  }
}

export async function detectNailsWithZoomRefinement(
  photos: Buffer[],
  detections: DetectedNail[],
  model = NAIL_STRIP_VISION_MODEL,
): Promise<{ nails: DetectedNail[]; crops: Array<{ photoIndex: number; cropBox: NailBox }> }> {
  const photoIndexes = detections.length
    ? [...new Set(detections.map((nail) => nail.photoIndex))].sort((a, b) => a - b)
    : await pickSharpestPhotoIndexes(photos, NAIL_DETECT_PHOTO_MAX)

  const crops: Array<{ photoIndex: number; cropBox: NailBox }> = []
  const batches = await Promise.all(
    photoIndexes.map(async (photoIndex) => {
      const photo = photos[photoIndex]
      if (!photo) return [] as DetectedNail[]
      const photoNails = detections.filter((nail) => nail.photoIndex === photoIndex)
      let region = unionDetectedNailBoxes(photoNails)
      if (!region) {
        region = await detectNailsRegionBox(photo, model)
      }
      if (!region) return [] as DetectedNail[]
      const padded = padNormalizedBox(region)
      try {
        const cropped = await cropOrientedPhotoToNormalizedBox(photo, padded)
        crops.push({ photoIndex, cropBox: cropped.cropBox })
        const prepared = await prepareVisionJpeg(cropped.crop)
        const zoomed = await detectNailsInVisionJpeg(prepared.jpeg, photoIndex, model, ZOOM_VISION_PROMPT)
        return zoomed.map((nail) => mapZoomedCropNailToFullImage(nail, cropped.cropBox))
      } catch (error) {
        console.warn('[detail-strip] zoomed crop detection failed', {
          photoIndex,
          message: error instanceof Error ? error.message : String(error),
        })
        return [] as DetectedNail[]
      }
    }),
  )

  return { nails: batches.flat(), crops }
}

export async function detectNailsFromPhotos(
  photos: Buffer[],
  model = NAIL_STRIP_VISION_MODEL,
): Promise<DetectedNail[]> {
  if (!photos.length) return []
  const selectedIndexes = await pickSharpestPhotoIndexes(photos, NAIL_DETECT_PHOTO_MAX)
  const errors: unknown[] = []
  const batches = await Promise.all(
    selectedIndexes.map(async (photoIndex) => {
      const photo = photos[photoIndex]
      if (!photo) return [] as DetectedNail[]
      try {
        return await detectNailsInSinglePhoto(photo, photoIndex, model)
      } catch (error) {
        errors.push(error)
        console.warn('[detail-strip] single photo detection failed', {
          photoIndex,
          message: error instanceof Error ? error.message : String(error),
        })
        return [] as DetectedNail[]
      }
    }),
  )

  const nails = batches.flat()
  const selected = selectBestNails(nails)
  console.info('[detail-strip] detected', {
    photoCount: photos.length,
    inspectedCount: selectedIndexes.length,
    rawCount: nails.length,
    selectedCount: selected.length,
    model,
  })
  if (!nails.length && errors.length === selectedIndexes.length && errors.length) {
    throw errors[errors.length - 1]
  }
  if (!nails.length && selectedIndexes.length) {
    throw new Error('Could not detect clear nails. Try a sharper front-facing photo of the finished set.')
  }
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

function nailTileVignetteSvg(width: number, height: number): Buffer {
  const clearStop = `${Math.round(NAIL_TILE_VIGNETTE_CLEAR * 100)}%`
  return Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="nailTileVignette" cx="50%" cy="50%" r="75%" fx="50%" fy="50%"><stop offset="0%" stop-color="${STRIP_BACKGROUND}" stop-opacity="0"/><stop offset="${clearStop}" stop-color="${STRIP_BACKGROUND}" stop-opacity="0"/><stop offset="100%" stop-color="${STRIP_BACKGROUND}" stop-opacity="${NAIL_TILE_VIGNETTE_OPACITY}"/></radialGradient></defs><rect x="0" y="0" width="${width}" height="${height}" fill="url(#nailTileVignette)"/></svg>`,
  )
}

export async function applyNailTileVignette(image: Buffer, width: number, height: number): Promise<Buffer> {
  return sharp(image)
    .ensureAlpha()
    .composite([{ input: nailTileVignetteSvg(width, height), blend: 'over' }])
    .png()
    .toBuffer()
}

function toPixel(value: number, size: number): number {
  return (normalizeCoord(value) / 1000) * size
}

async function extractCenteredSquare(
  image: Buffer,
  width: number,
  height: number,
  centerX: number,
  centerY: number,
  size: number,
): Promise<Buffer> {
  const half = size / 2
  const left = Math.floor(centerX - half)
  const top = Math.floor(centerY - half)
  const padLeft = Math.max(0, -left)
  const padTop = Math.max(0, -top)
  const padRight = Math.max(0, left + size - width)
  const padBottom = Math.max(0, top + size - height)
  let source = image
  if (padLeft || padTop || padRight || padBottom) {
    source = await sharp(image)
      .extend({
        left: padLeft,
        top: padTop,
        right: padRight,
        bottom: padBottom,
        extendWith: 'mirror',
      })
      .toBuffer()
  }
  return sharp(source)
    .extract({
      left: left + padLeft,
      top: top + padTop,
      width: size,
      height: size,
    })
    .toBuffer()
}

export function orientedNailBoxSize(
  box: { xmin: number; ymin: number; xmax: number; ymax: number },
  cuticle: NailPoint,
  tip: NailPoint,
): { nailLength: number; nailWidth: number } {
  const boxW = Math.max(8, box.xmax - box.xmin)
  const boxH = Math.max(8, box.ymax - box.ymin)
  const dx = tip.x - cuticle.x
  const dy = tip.y - cuticle.y
  const axis = Math.hypot(dx, dy)
  if (axis < 1) {
    return { nailLength: Math.max(boxW, boxH), nailWidth: Math.min(boxW, boxH) }
  }
  const ux = dx / axis
  const uy = dy / axis
  const px = -uy
  const py = ux
  const corners = [
    { x: box.xmin, y: box.ymin },
    { x: box.xmax, y: box.ymin },
    { x: box.xmin, y: box.ymax },
    { x: box.xmax, y: box.ymax },
  ]
  let minAlong = Infinity
  let maxAlong = -Infinity
  let minAcross = Infinity
  let maxAcross = -Infinity
  for (const corner of corners) {
    const along = corner.x * ux + corner.y * uy
    const across = corner.x * px + corner.y * py
    minAlong = Math.min(minAlong, along)
    maxAlong = Math.max(maxAlong, along)
    minAcross = Math.min(minAcross, across)
    maxAcross = Math.max(maxAcross, across)
  }
  return {
    nailLength: Math.max(8, maxAlong - minAlong),
    nailWidth: Math.max(8, maxAcross - minAcross),
  }
}

export function isElongatedNailBox(nailLength: number, nailWidth: number): boolean {
  return nailLength > NAIL_ELONGATED_ASPECT * nailWidth
}

export function nailTileCropCenter(
  box: { xmin: number; ymin: number; xmax: number; ymax: number },
  cuticle: NailPoint,
  tip: NailPoint,
): NailPoint {
  const { nailLength, nailWidth } = orientedNailBoxSize(box, cuticle, tip)
  if (!isElongatedNailBox(nailLength, nailWidth)) {
    return { x: (box.xmin + box.xmax) / 2, y: (box.ymin + box.ymax) / 2 }
  }
  return {
    x: clamp((cuticle.x + tip.x) / 2, box.xmin, box.xmax),
    y: clamp((cuticle.y + tip.y) / 2, box.ymin, box.ymax),
  }
}

export function nailPlateLength(cuticle: NailPoint, tip: NailPoint): number {
  return Math.hypot(tip.x - cuticle.x, tip.y - cuticle.y)
}

function reliableNailPlateLength(plateLength: number | undefined, nailLength: number, nailWidth: number): number | null {
  if (plateLength == null || !Number.isFinite(plateLength)) return null
  if (plateLength < nailWidth * 0.85) return null
  if (plateLength > nailLength * 1.08) return null
  return plateLength
}

export function nailTileCropSize(
  boxW: number,
  boxH: number,
  tileWidth: number,
  tileHeight: number,
  oriented?: { nailLength: number; nailWidth: number; plateLength?: number },
): { cropW: number; cropH: number; nailLength: number; nailWidth: number } {
  const nailLength = Math.max(8, oriented?.nailLength ?? Math.max(boxW, boxH))
  const nailWidth = Math.max(8, oriented?.nailWidth ?? Math.min(boxW, boxH))
  const plateLength = reliableNailPlateLength(oriented?.plateLength, nailLength, nailWidth)
  const fingerShaft =
    isElongatedNailBox(nailLength, nailWidth) && (plateLength == null || plateLength < nailLength * 0.75)
  const lengthForCrop = fingerShaft
    ? (plateLength ?? Math.min(nailLength, NAIL_ELONGATED_ASPECT * nailWidth))
    : (plateLength ?? nailLength)
  const cropH = Math.max(
    lengthForCrop / NAIL_TILE_HEIGHT_FILL,
    (nailWidth / NAIL_TILE_WIDTH_FILL) * (tileHeight / tileWidth),
  )
  const cropW = cropH * (tileWidth / tileHeight)
  return { cropW, cropH, nailLength, nailWidth }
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
  const boxW = Math.max(8, box.xmax - box.xmin)
  const boxH = Math.max(8, box.ymax - box.ymin)
  const orientedSize = orientedNailBoxSize(box, cuticle, tip)
  const { cropW, cropH } = nailTileCropSize(boxW, boxH, tileWidth, tileHeight, {
    ...orientedSize,
    plateLength: nailPlateLength(cuticle, tip),
  })
  const center = nailTileCropCenter(box, cuticle, tip)
  const rotation = uprightRotationDegrees(cuticle, tip) + (nail.extraRotation || 0)
  return renderCroppedNailTile(
    oriented,
    width,
    height,
    center.x,
    center.y,
    cropW,
    cropH,
    rotation,
    tileWidth,
    tileHeight,
    tileRadius,
  )
}

async function renderCroppedNailTile(
  oriented: Buffer,
  width: number,
  height: number,
  centerX: number,
  centerY: number,
  cropW: number,
  cropH: number,
  rotation: number,
  tileWidth: number,
  tileHeight: number,
  tileRadius: number,
): Promise<Buffer> {
  const extractSize = Math.max(16, Math.ceil(Math.hypot(cropW, cropH) + 8))
  const square = await extractCenteredSquare(oriented, width, height, centerX, centerY, extractSize)
  const rotated = await sharp(square)
    .rotate(rotation, { background: TILE_BG })
    .png()
    .toBuffer()
  const rotatedMeta = await sharp(rotated).metadata()
  const rotatedW = rotatedMeta.width || extractSize
  const rotatedH = rotatedMeta.height || extractSize

  const cropWidth = Math.max(1, Math.min(Math.round(cropW), rotatedW))
  const cropHeight = Math.max(1, Math.min(Math.round(cropH), rotatedH))
  const cropLeft = clamp(Math.round(rotatedW / 2 - cropWidth / 2), 0, Math.max(0, rotatedW - cropWidth))
  const cropTop = clamp(Math.round(rotatedH / 2 - cropHeight / 2), 0, Math.max(0, rotatedH - cropHeight))

  const cropped = await sharp(rotated)
    .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
    .resize(tileWidth, tileHeight, { fit: 'cover' })
    .png()
    .toBuffer()

  const vignetted = await applyNailTileVignette(cropped, tileWidth, tileHeight)
  return applyRoundedMask(vignetted, tileWidth, tileHeight, tileRadius)
}

export async function renderDetailStripTile(
  image: Buffer,
  tile: DetailStripTile,
  tileWidth: number,
  tileHeight: number,
  tileRadius: number,
): Promise<Buffer> {
  const spec = clampDetailStripTile(tile)
  const oriented = await sharp(image, { failOn: 'none' }).rotate().toBuffer()
  const meta = await sharp(oriented).metadata()
  const width = meta.width || 0
  const height = meta.height || 0
  if (!(width > 1) || !(height > 1)) {
    throw new Error('Could not read that nail photo.')
  }

  const minSide = Math.min(width, height)
  const cropH = Math.max(16, (spec.cropSize / spec.zoom) * minSide)
  const cropW = cropH * (tileWidth / tileHeight)
  return renderCroppedNailTile(
    oriented,
    width,
    height,
    spec.cx * width,
    spec.cy * height,
    cropW,
    cropH,
    spec.rotation,
    tileWidth,
    tileHeight,
    tileRadius,
  )
}

export async function detailStripTilesFromDetectedNails(
  photos: Buffer[],
  nails: DetectedNail[],
  photoRefs: DetailStripPhotoRef[],
): Promise<DetailStripTile[]> {
  const layout = stripLayout(Math.max(nails.length, 1))
  const tiles: DetailStripTile[] = []
  for (const nail of nails) {
    const photo = photos[nail.photoIndex]
    const ref = photoRefs[nail.photoIndex]
    if (!photo || !ref) continue
    const oriented = await sharp(photo, { failOn: 'none' }).rotate().toBuffer()
    const meta = await sharp(oriented).metadata()
    const width = meta.width || 0
    const height = meta.height || 0
    if (!(width > 1) || !(height > 1)) continue

    const cuticle = { x: toPixel(nail.cuticle.x, width), y: toPixel(nail.cuticle.y, height) }
    const tip = { x: toPixel(nail.tip.x, width), y: toPixel(nail.tip.y, height) }
    const box = {
      xmin: toPixel(nail.box.xmin, width),
      ymin: toPixel(nail.box.ymin, height),
      xmax: toPixel(nail.box.xmax, width),
      ymax: toPixel(nail.box.ymax, height),
    }
    const boxW = Math.max(8, box.xmax - box.xmin)
    const boxH = Math.max(8, box.ymax - box.ymin)
    const orientedSize = orientedNailBoxSize(box, cuticle, tip)
    const { cropH } = nailTileCropSize(boxW, boxH, layout.tileWidth, layout.tileHeight, {
      ...orientedSize,
      plateLength: nailPlateLength(cuticle, tip),
    })
    const center = nailTileCropCenter(box, cuticle, tip)
    const minSide = Math.min(width, height)
    tiles.push(
      clampDetailStripTile({
        photoIndex: ref.photoIndex,
        photoId: ref.photoId,
        cx: center.x / width,
        cy: center.y / height,
        cropSize: cropH / minSide,
        zoom: 1,
        rotation: uprightRotationDegrees(cuticle, tip) + (nail.extraRotation || 0),
      }),
    )
  }
  return tiles
}

function qaBadgeSvg(index: number, size: number): Buffer {
  const label = String(index)
  return Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${size}" height="${size}" rx="6" ry="6" fill="#ffffff"/><text x="${size / 2}" y="${size * 0.72}" text-anchor="middle" font-size="${Math.round(size * 0.62)}" font-family="Arial, sans-serif" font-weight="700" fill="#111111">${label}</text></svg>`,
  )
}

export async function buildNailQaContactSheet(tiles: Buffer[]): Promise<Buffer> {
  if (!tiles.length) {
    throw new Error('Need candidate tiles to build a QA contact sheet.')
  }
  const metas = await Promise.all(tiles.map((tile) => sharp(tile).metadata()))
  const tileWidth = metas[0]?.width || 220
  const tileHeight = metas[0]?.height || 280
  const gap = 10
  const padding = 12
  const cols = Math.min(4, tiles.length)
  const rows = Math.ceil(tiles.length / cols)
  const width = padding * 2 + cols * tileWidth + (cols - 1) * gap
  const height = padding * 2 + rows * tileHeight + (rows - 1) * gap
  const badge = Math.max(22, Math.round(tileWidth * 0.14))

  const overlays: sharp.OverlayOptions[] = []
  for (let index = 0; index < tiles.length; index += 1) {
    const tile = tiles[index]
    if (!tile) continue
    const col = index % cols
    const row = Math.floor(index / cols)
    const left = padding + col * (tileWidth + gap)
    const top = padding + row * (tileHeight + gap)
    overlays.push({ input: tile, left, top })
    overlays.push({ input: qaBadgeSvg(index, badge), left: left + 6, top: top + 6 })
  }

  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { ...TILE_BG, alpha: 1 },
    },
  })
    .composite(overlays)
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer()
}

export async function inspectNailTilesWithVision(
  contactSheet: Buffer,
  tileCount: number,
  model = NAIL_STRIP_VISION_MODEL,
): Promise<NailQaTile[]> {
  const jpeg = await sharp(contactSheet).jpeg({ quality: 82, mozjpeg: true }).toBuffer()
  const result = await runVisionJson(
    QA_PROMPT,
    jpeg,
    `Inspect tiles 0 through ${Math.max(0, tileCount - 1)}.`,
    nailQaSchema,
    'NailTileQa',
    'Visual QA results for numbered candidate nail tiles.',
    model,
  )
  const outputRecord = asRecord(result.output)
  if (Array.isArray(outputRecord?.tiles) && outputRecord.tiles.length) {
    const parsed = nailQaSchema.safeParse({ tiles: outputRecord.tiles })
    if (parsed.success) {
      return parsed.data.tiles.map((tile) => ({
        ...tile,
        index: Math.round(tile.index),
        tipDirection: tile.tipDirection ?? 'unclear',
        score: clamp(tile.score, 0, 1),
      }))
    }
    return parseNailQaJson(JSON.stringify({ tiles: outputRecord.tiles }))
  }
  return parseNailQaJson(result.text)
}

export async function verifyAndRefineNails(
  photos: Buffer[],
  detections: DetectedNail[],
  inspect: NailQaInspector = inspectNailTilesWithVision,
): Promise<DetectedNail[]> {
  const fallback = selectBestNails(detections)
  const candidates = selectNailQaCandidates(detections)
  if (candidates.length < NAIL_SELECT_MIN) return fallback

  try {
    const layout = stripLayout(Math.max(candidates.length, NAIL_SELECT_MIN))
    const tiles: Buffer[] = []
    for (const nail of candidates) {
      const photo = photos[nail.photoIndex]
      if (!photo) continue
      tiles.push(await renderNormalizedNailTile(photo, nail, layout.tileWidth, layout.tileHeight, layout.tileRadius))
    }
    if (tiles.length < NAIL_SELECT_MIN) return fallback

    const sheet = await buildNailQaContactSheet(tiles)
    const qaTiles = await inspect(sheet, tiles.length)
    const inspected = candidates.slice(0, tiles.length)
    const corrected = applyNailQaCorrections(inspected, qaTiles)
    const refined = selectQaRefinedNails(corrected)
    if (refined.length >= NAIL_SELECT_MIN) return refined

    const recovered = recoverNonFabricNailQaTiles(inspected, qaTiles)
    const recoveredSelected = selectQaRefinedNails(recovered)
    if (recoveredSelected.length >= NAIL_SELECT_MIN) {
      console.info('[detail-strip] kept non-fabric QA tiles after sheer or nude rejection', {
        recoveredCount: recoveredSelected.length,
      })
      return recoveredSelected
    }
    return fallback
  } catch (error) {
    console.warn('[detail-strip] QA refinement failed, using initial selection.', {
      message: error instanceof Error ? error.message : String(error),
    })
    return fallback
  }
}

async function compositeRenderedStrip(tileBuffers: Buffer[]): Promise<{
  png: Buffer
  slices: NailStripSlice[]
  width: number
  height: number
}> {
  const layout = stripLayout(tileBuffers.length)
  const overlays: sharp.OverlayOptions[] = []
  for (let index = 0; index < tileBuffers.length; index += 1) {
    const tile = tileBuffers[index]
    const slot = layout.tiles[index]
    if (!tile || !slot) continue
    overlays.push({ input: tile, left: slot.x, top: slot.y })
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
      ...overlays,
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
  const slices = layout.tiles.slice(0, overlays.length).map((tile, index) => ({
    index,
    x: tile.x / layout.width,
    y: tile.y / layout.height,
    width: tile.width / layout.width,
    height: tile.height / layout.height,
  }))

  return {
    png,
    slices,
    width: layout.width,
    height: layout.height,
  }
}

export async function compositeNailStrip(
  photos: Buffer[],
  nails: DetectedNail[],
): Promise<GeneratedNailStrip> {
  if (nails.length < NAIL_SELECT_MIN) {
    throw new Error('Need at least 2 clear nail plates to build a close-up strip.')
  }
  const layout = stripLayout(nails.length)
  const tiles: Buffer[] = []
  const keptNails: DetectedNail[] = []

  for (let index = 0; index < nails.length; index += 1) {
    const nail = nails[index]
    const slot = layout.tiles[index]
    if (!nail || !slot) continue
    const photo = photos[nail.photoIndex]
    if (!photo) continue
    tiles.push(await renderNormalizedNailTile(photo, nail, slot.width, slot.height, layout.tileRadius))
    keptNails.push(nail)
  }

  if (tiles.length < NAIL_SELECT_MIN) {
    throw new Error('Need at least 2 clear nail plates to build a close-up strip.')
  }

  const composed = await compositeRenderedStrip(tiles)
  return {
    ...composed,
    nails: keptNails,
  }
}

export async function compositeNailStripFromTiles(
  photos: Buffer[],
  tiles: DetailStripTile[],
): Promise<GeneratedNailStrip> {
  if (tiles.length < DETAIL_STRIP_TILE_MIN || tiles.length > DETAIL_STRIP_TILE_MAX) {
    throw new Error('Choose between 1 and 5 nail tiles.')
  }
  const layout = stripLayout(tiles.length)
  const rendered: Buffer[] = []
  const kept: DetailStripTile[] = []

  for (const tile of tiles) {
    const spec = clampDetailStripTile(tile)
    const photo = photos[spec.photoIndex]
    if (!photo) {
      throw new Error('Each tile needs a still photo from this set.')
    }
    rendered.push(await renderDetailStripTile(photo, spec, layout.tileWidth, layout.tileHeight, layout.tileRadius))
    kept.push(spec)
  }

  const composed = await compositeRenderedStrip(rendered)
  return {
    ...composed,
    nails: [],
    tiles: kept,
  }
}

async function runNailStripVisionPass(
  photos: Buffer[],
  model: string,
  deps: NailStripGenerateDeps = {},
): Promise<{ found: DetectedNail[]; refined: DetectedNail[] }> {
  const found = deps.detect ? await deps.detect(photos, model) : await detectNailsFromPhotos(photos, model)
  const inspect =
    deps.inspect ?? ((contactSheet: Buffer, tileCount: number) => inspectNailTilesWithVision(contactSheet, tileCount, model))
  const refined = await verifyAndRefineNails(photos, found, inspect)
  return { found, refined }
}

async function refineNailsWithZoomedCrop(
  photos: Buffer[],
  found: DetectedNail[],
  refined: DetectedNail[],
  inspect: NailQaInspector,
): Promise<DetectedNail[]> {
  if (!shouldRunZoomedCropRefinement(refined, found)) return refined
  try {
    const zoomed = await detectNailsWithZoomRefinement(photos, found, NAIL_STRIP_VISION_MODEL)
    if (!zoomed.nails.length) return refined
    const zoomRefined = await verifyAndRefineNails(photos, zoomed.nails, inspect)
    const picked = pickBetterNailStripPass(refined, zoomRefined)
    console.info('[detail-strip] ran zoomed crop refinement', {
      crops: zoomed.crops,
      stage1Count: refined.length,
      stage2Count: zoomRefined.length,
      stage1Centered: countCenteredNailTiles(refined),
      stage2Centered: countCenteredNailTiles(zoomRefined),
      pickedStage2: picked === zoomRefined,
    })
    return picked
  } catch (error) {
    console.warn('[detail-strip] zoomed crop refinement failed', {
      message: error instanceof Error ? error.message : String(error),
    })
    return refined
  }
}

export async function generateNailStripFromImages(
  photos: Buffer[],
  detections?: DetectedNail[],
  deps: NailStripGenerateDeps = {},
): Promise<GeneratedNailStrip> {
  if (detections) {
    const selected = selectBestNails(detections)
    if (selected.length < NAIL_SELECT_MIN) {
      throw new Error('Could not detect clear nails. Try a sharper front-facing photo of the finished set.')
    }
    return compositeNailStrip(photos, selected)
  }

  let primaryFound: DetectedNail[] = []
  let primary: DetectedNail[] = []
  let primaryError: unknown
  try {
    const pass = await runNailStripVisionPass(photos, NAIL_STRIP_VISION_MODEL, deps)
    primaryFound = pass.found
    primary = pass.refined
  } catch (error) {
    primaryError = error
  }

  let selected = primary
  const inspect =
    deps.inspect ??
    ((contactSheet: Buffer, tileCount: number) =>
      inspectNailTilesWithVision(contactSheet, tileCount, NAIL_STRIP_VISION_MODEL))
  if (!deps.detect) {
    selected = await refineNailsWithZoomedCrop(photos, primaryFound, selected, inspect)
  }

  if (primaryError || shouldEscalateNailStripPass(selected)) {
    console.info('[detail-strip] escalated to fallback model', {
      primaryCentered: countCenteredNailTiles(primary),
      primaryUsable: primary.length,
      fallbackModel: NAIL_STRIP_FALLBACK_VISION_MODEL,
      primaryFailed: Boolean(primaryError),
    })
    try {
      const fallback = await runNailStripVisionPass(photos, NAIL_STRIP_FALLBACK_VISION_MODEL, deps)
      selected =
        primaryError && selected.length < NAIL_SELECT_MIN
          ? fallback.refined
          : pickBetterNailStripPass(selected, fallback.refined)
    } catch (fallbackError) {
      if (primaryError && selected.length < NAIL_SELECT_MIN) throw fallbackError
      selected = selected.length >= NAIL_SELECT_MIN ? selected : primary
    }
  }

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
