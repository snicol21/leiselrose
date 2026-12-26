import { isVideoMedia } from './media'

export type ShareCardKind = 'story' | 'post'

export type ShareCardInput = {
  title: string
  photoUrl?: string | null
  stripUrl?: string | null
  kind: ShareCardKind
}

const BLACK = '#0B0A0C'
const WHITE = '#FFFFFF'
const PEACH = '#F4B2A1'

function cardSize(kind: ShareCardKind) {
  return kind === 'story' ? { width: 1080, height: 1920 } : { width: 1080, height: 1080 }
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const absolute = new URL(url, window.location.origin).toString()
  const response = await fetch(absolute)
  if (!response.ok) throw new Error('Could not load image')
  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.decoding = 'async'
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('Could not decode image'))
      image.src = objectUrl
    })
    return image
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const scale = Math.max(width / image.width, height / image.height)
  const sw = width / scale
  const sh = height / scale
  const sx = (image.width - sw) / 2
  const sy = (image.height - sh) / 2
  ctx.drawImage(image, sx, sy, sw, sh, x, y, width, height)
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

function wrapTitle(ctx: CanvasRenderingContext2D, title: string, maxWidth: number, maxLines: number): string[] {
  const words = title.trim().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (ctx.measureText(next).width <= maxWidth) {
      current = next
      continue
    }
    if (current) lines.push(current)
    current = word
    if (lines.length === maxLines - 1) break
  }
  if (current && lines.length < maxLines) lines.push(current)
  return lines.length ? lines : ['Leisel Rose set']
}

export async function renderShareCard(input: ShareCardInput): Promise<Blob> {
  const { width, height } = cardSize(input.kind)
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready
    } catch {
      // Continue with fallback fonts if the webfont loader is unavailable.
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')

  ctx.fillStyle = BLACK
  ctx.fillRect(0, 0, width, height)

  const inset = input.kind === 'story' ? 48 : 36
  ctx.strokeStyle = PEACH
  ctx.lineWidth = 6
  roundRect(ctx, inset, inset, width - inset * 2, height - inset * 2, 42)
  ctx.stroke()

  const wordmark = await loadImage('/brand/leisel-rose-wordmark.png')
  const wordmarkWidth = input.kind === 'story' ? 620 : 520
  const wordmarkHeight = Math.round(wordmarkWidth * (320 / 825))
  const wordmarkX = (width - wordmarkWidth) / 2
  const wordmarkY = input.kind === 'story' ? 92 : 64
  ctx.drawImage(wordmark, wordmarkX, wordmarkY, wordmarkWidth, wordmarkHeight)

  let photo: HTMLImageElement | null = null
  if (input.photoUrl && !isVideoMedia({ url: input.photoUrl })) {
    try {
      photo = await loadImage(input.photoUrl)
    } catch {
      photo = null
    }
  }

  let strip: HTMLImageElement | null = null
  if (input.stripUrl) {
    try {
      strip = await loadImage(input.stripUrl)
    } catch {
      strip = null
    }
  }

  const contentX = inset + 36
  const contentW = width - (inset + 36) * 2
  const photoTop = wordmarkY + wordmarkHeight + (input.kind === 'story' ? 48 : 28)
  const footerH = input.kind === 'story' ? 260 : 196
  const stripH = strip ? (input.kind === 'story' ? 168 : 118) : 0
  const photoBottom = height - inset - footerH - (strip ? stripH + 24 : 0)
  const photoH = Math.max(240, photoBottom - photoTop)

  ctx.save()
  roundRect(ctx, contentX, photoTop, contentW, photoH, 28)
  ctx.clip()
  if (photo) {
    drawCover(ctx, photo, contentX, photoTop, contentW, photoH)
  } else {
    ctx.fillStyle = '#141418'
    ctx.fillRect(contentX, photoTop, contentW, photoH)
    ctx.fillStyle = PEACH
    ctx.font = '500 36px Outfit, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Leisel Rose', width / 2, photoTop + photoH / 2)
  }
  ctx.restore()

  ctx.strokeStyle = 'rgba(244, 178, 161, 0.55)'
  ctx.lineWidth = 2
  roundRect(ctx, contentX, photoTop, contentW, photoH, 28)
  ctx.stroke()

  if (strip) {
    const stripY = photoTop + photoH + 24
    ctx.save()
    roundRect(ctx, contentX, stripY, contentW, stripH, 20)
    ctx.clip()
    drawCover(ctx, strip, contentX, stripY, contentW, stripH)
    ctx.restore()
    ctx.strokeStyle = 'rgba(244, 178, 161, 0.55)'
    ctx.lineWidth = 2
    roundRect(ctx, contentX, stripY, contentW, stripH, 20)
    ctx.stroke()
  }

  ctx.fillStyle = WHITE
  ctx.textAlign = 'center'
  ctx.font = input.kind === 'story' ? '600 68px Fraunces, Georgia, serif' : '600 52px Fraunces, Georgia, serif'
  const titleLines = wrapTitle(ctx, input.title, contentW, 2)
  const titleStart = height - inset - (input.kind === 'story' ? 168 : 128)
  titleLines.forEach((line, index) => {
    ctx.fillText(line, width / 2, titleStart + index * (input.kind === 'story' ? 74 : 58))
  })

  ctx.fillStyle = PEACH
  ctx.font = '500 36px Outfit, sans-serif'
  ctx.fillText('leiselrose.com', width / 2, height - inset - 42)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Could not create share card')
  return blob
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
