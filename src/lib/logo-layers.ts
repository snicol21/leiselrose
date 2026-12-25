import { isPeachPixel, isWordmarkPixelVisible } from '@/lib/logo-calligraphy'
import { LOGO_HEIGHT, LOGO_WIDTH, LOGO_WORDMARK_SRC } from '@/components/logoWritePaths'

export type LetterKey = 'L' | 'eisel' | 'dot' | 'R' | 'ose'
export type LogoLayerKey = LetterKey | 'vine'
export type LogoLayerBitmaps = Record<LogoLayerKey, ImageBitmap>

export const LETTER_KEYS: LetterKey[] = ['L', 'eisel', 'dot', 'R', 'ose']
export const LAYER_KEYS: LogoLayerKey[] = [...LETTER_KEYS, 'vine']

let cachedLayers: Promise<{ layers: LogoLayerBitmaps; master: ImageBitmap }> | null = null

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Failed to load ${src}`))
    image.src = src
  })
}

function letterKeyFor(cx: number, cy: number, count: number): LetterKey {
  if (count < 220 && cy < 130 && cx > 260 && cx < 310) return 'dot'
  if (cy >= 200 && cx <= 280) return 'L'
  if (cx < 200) return 'L'
  if (cx < 420) return 'eisel'
  if (cx < 680) return 'R'
  return 'ose'
}

function floodLetterKey(
  letterMask: Uint8Array,
  width: number,
  height: number,
  start: number,
  seen: Uint8Array,
): { key: LetterKey; pixels: number[] } {
  const stack = [start]
  const pixels: number[] = []
  seen[start] = 1
  let sumX = 0
  let sumY = 0
  while (stack.length) {
    const index = stack.pop() as number
    pixels.push(index)
    const x = index % width
    const y = (index / width) | 0
    sumX += x
    sumY += y
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const next = ny * width + nx
        if (seen[next] || !letterMask[next]) continue
        seen[next] = 1
        stack.push(next)
      }
    }
  }
  return { key: letterKeyFor(sumX / pixels.length, sumY / pixels.length, pixels.length), pixels }
}

async function decodeBitmap(source: CanvasImageSource) {
  if (typeof createImageBitmap === 'function') return createImageBitmap(source)
  throw new Error('ImageBitmap unsupported')
}

async function splitWordmarkLayers() {
  const image = await loadImage(LOGO_WORDMARK_SRC)
  if (typeof image.decode === 'function') {
    try {
      await image.decode()
    } catch {
      // Continue with the loaded pixels if decode is unavailable.
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = LOGO_WIDTH
  canvas.height = LOGO_HEIGHT
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas unsupported')
  ctx.drawImage(image, 0, 0, LOGO_WIDTH, LOGO_HEIGHT)
  const source = ctx.getImageData(0, 0, LOGO_WIDTH, LOGO_HEIGHT)
  const { data } = source
  const seen = new Uint8Array(LOGO_WIDTH * LOGO_HEIGHT)
  const buckets: Record<LogoLayerKey, ImageData> = {
    L: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
    eisel: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
    dot: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
    R: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
    ose: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
    vine: ctx.createImageData(LOGO_WIDTH, LOGO_HEIGHT),
  }

  const letterMask = new Uint8Array(LOGO_WIDTH * LOGO_HEIGHT)
  for (let i = 0; i < LOGO_WIDTH * LOGO_HEIGHT; i += 1) {
    const offset = i * 4
    const r = data[offset]
    const g = data[offset + 1]
    const b = data[offset + 2]
    const alpha = data[offset + 3]
    if (!isWordmarkPixelVisible(r, g, b, alpha)) continue
    if (isPeachPixel(r, g, b, alpha)) {
      buckets.vine.data[offset] = r
      buckets.vine.data[offset + 1] = g
      buckets.vine.data[offset + 2] = b
      buckets.vine.data[offset + 3] = alpha
    } else {
      letterMask[i] = 1
    }
  }

  for (let i = 0; i < LOGO_WIDTH * LOGO_HEIGHT; i += 1) {
    if (seen[i] || !letterMask[i]) continue
    const { key, pixels } = floodLetterKey(letterMask, LOGO_WIDTH, LOGO_HEIGHT, i, seen)
    const touchesLetterBand = pixels.some((pixel) => ((pixel / LOGO_WIDTH) | 0) < 198)
    const target = (touchesLetterBand ? buckets[key] : buckets.vine).data
    for (const pixel of pixels) {
      const p = pixel * 4
      target[p] = data[p]
      target[p + 1] = data[p + 1]
      target[p + 2] = data[p + 2]
      target[p + 3] = data[p + 3]
    }
  }

  const layers = {} as LogoLayerBitmaps
  for (const key of LAYER_KEYS) {
    const layer = document.createElement('canvas')
    layer.width = LOGO_WIDTH
    layer.height = LOGO_HEIGHT
    const layerCtx = layer.getContext('2d')
    if (!layerCtx) throw new Error('Canvas unsupported')
    layerCtx.putImageData(buckets[key], 0, 0)
    layers[key] = await decodeBitmap(layer)
  }
  const master = await decodeBitmap(image)
  return { layers, master }
}

export function loadLogoArtwork() {
  if (!cachedLayers) cachedLayers = splitWordmarkLayers()
  return cachedLayers
}

if (typeof window !== 'undefined') {
  void loadLogoArtwork().catch(() => undefined)
}
