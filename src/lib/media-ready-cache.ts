const readyMedia = new Set<string>()
const heldMedia = new Map<string, HTMLImageElement>()
const mediaBitmaps = new Map<string, ImageBitmap>()
const mediaFrames = new Map<string, HTMLCanvasElement>()

function mediaKey(src: string) {
  return src.split('#')[0]?.split('?')[0] || src
}

export function rememberReadyMedia(src: string | null | undefined, image?: CanvasImageSource | null) {
  if (!src) return
  readyMedia.add(src)
  if (typeof Image !== 'undefined' && !heldMedia.has(src)) {
    const held = new Image()
    held.decoding = 'sync'
    held.src = src
    heldMedia.set(src, held)
  }
  if (!image || typeof createImageBitmap !== 'function' || mediaBitmaps.has(src)) return
  void createImageBitmap(image)
    .then((bitmap) => {
      mediaBitmaps.get(src)?.close()
      mediaBitmaps.set(src, bitmap)
    })
    .catch(() => undefined)
}

export function rememberVideoFrame(
  keys: Array<string | null | undefined>,
  video: HTMLVideoElement | null | undefined,
) {
  if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) return
  if (typeof document === 'undefined') return
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const context = canvas.getContext('2d')
  if (!context) return
  try {
    context.drawImage(video, 0, 0)
  } catch {
    return
  }
  for (const key of keys) {
    if (key) mediaFrames.set(mediaKey(key), canvas)
  }
}

export function rememberVisibleVideoFrames() {
  if (typeof document === 'undefined') return
  for (const node of document.querySelectorAll('video')) {
    if (!(node instanceof HTMLVideoElement)) continue
    const media = node.closest('.set-media')
    const poster = media?.querySelector('img.card-photo, img.detail-photo')
    rememberVideoFrame(
      [
        node.currentSrc,
        node.getAttribute('src'),
        poster instanceof HTMLImageElement ? poster.currentSrc || poster.src : null,
      ],
      node,
    )
  }
}

export function mediaAlreadyReady(src: string | null | undefined) {
  return Boolean(src && readyMedia.has(src))
}

export function mediaFrame(...sources: Array<string | null | undefined>) {
  for (const src of sources) {
    if (!src) continue
    const key = mediaKey(src)
    const frame = mediaFrames.get(key) ?? mediaBitmaps.get(src) ?? mediaBitmaps.get(key)
    if (frame) return frame
  }
  return null
}
