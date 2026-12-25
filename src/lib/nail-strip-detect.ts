import {
  cleanDetection,
  pickBestHandIndex,
  tilesFromHand,
  type Landmark,
  type NailTile,
  type PixelBuffer,
} from './nail-strip'

const MEDIAPIPE_VERSION = '1.5.0'
const WASM_ROOT = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`
const MODEL_PATH =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

type HandLandmarkerLike = {
  detect: (image: ImageBitmap | HTMLImageElement | HTMLCanvasElement) => {
    landmarks: Landmark[][]
  }
}

let landmarkerPromise: Promise<HandLandmarkerLike> | null = null

async function loadVisionTasks() {
  // Load the browser bundle from the CDN so Turbopack does not try to parse MediaPipe's runtime import().
  const moduleUrl = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/vision_bundle.mjs`
  return import(/* webpackIgnore: true */ moduleUrl) as Promise<typeof import('@mediapipe/tasks-vision')>
}

async function createLandmarker(delegate: 'GPU' | 'CPU'): Promise<HandLandmarkerLike> {
  const { FilesetResolver, HandLandmarker } = await loadVisionTasks()
  const vision = await FilesetResolver.forVisionTasks(WASM_ROOT)
  return HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: MODEL_PATH,
      delegate,
    },
    runningMode: 'IMAGE',
    numHands: 2,
    minHandDetectionConfidence: 0.45,
    minHandPresenceConfidence: 0.45,
  })
}

export async function getHandLandmarker(): Promise<HandLandmarkerLike> {
  if (!landmarkerPromise) {
    landmarkerPromise = createLandmarker('GPU').catch(() => createLandmarker('CPU'))
  }
  return landmarkerPromise
}

export async function loadImageBitmap(source: Blob | string): Promise<ImageBitmap> {
  if (typeof source !== 'string') {
    return createImageBitmap(source, { imageOrientation: 'from-image' })
  }
  const response = await fetch(source, { credentials: 'include', mode: 'cors' })
  if (!response.ok) throw new Error('Could not load that photo.')
  const blob = await response.blob()
  return createImageBitmap(blob, { imageOrientation: 'from-image' })
}

export function bitmapToPixelBuffer(bitmap: ImageBitmap): PixelBuffer {
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    return { width: bitmap.width, height: bitmap.height, data: new Uint8ClampedArray() }
  }
  ctx.drawImage(bitmap, 0, 0)
  const image = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
  return { width: image.width, height: image.height, data: image.data }
}

export type NailStripDetection = {
  tiles: NailTile[]
  clean: boolean
  bitmap: ImageBitmap
}

export async function detectNailStrip(source: Blob | string): Promise<NailStripDetection | null> {
  const bitmap = await loadImageBitmap(source)
  const landmarker = await getHandLandmarker()
  const result = landmarker.detect(bitmap)
  const hands = result.landmarks || []
  const best = pickBestHandIndex(hands, bitmap.width, bitmap.height)
  if (best < 0) {
    bitmap.close()
    return null
  }
  const buffer = bitmapToPixelBuffer(bitmap)
  const tiles = tilesFromHand(hands[best] || [], bitmap.width, bitmap.height, buffer)
  if (!tiles.length) {
    bitmap.close()
    return null
  }
  return { tiles, clean: cleanDetection(tiles), bitmap }
}

export async function detectBestNailStrip(
  sources: Array<Blob | string>,
): Promise<(NailStripDetection & { sourceIndex: number }) | null> {
  let best: (NailStripDetection & { sourceIndex: number; score: number }) | null = null
  for (let index = 0; index < sources.length; index += 1) {
    const source = sources[index]
    if (!source) continue
    try {
      const detected = await detectNailStrip(source)
      if (!detected) continue
      const score = detected.tiles.length + (detected.clean ? 2 : 0)
      if (!best || score > best.score) {
        best?.bitmap.close()
        best = { ...detected, sourceIndex: index, score }
      } else {
        detected.bitmap.close()
      }
    } catch (error) {
      console.warn('Nail strip detection skipped a photo.', error)
    }
  }
  if (!best) return null
  return { tiles: best.tiles, clean: best.clean, bitmap: best.bitmap, sourceIndex: best.sourceIndex }
}
