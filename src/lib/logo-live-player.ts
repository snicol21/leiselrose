
import { LOGO_HEIGHT, LOGO_WIDTH } from '@/components/logoWritePaths'
import { LOGO_ANIMATION_MS } from './logo-calligraphy'
import { loadLogoArtwork } from './logo-layers'
import { createPaintSurfaces, paintLogoFrame, prepareLogoPaint, releaseLogoPaint } from './logo-paint'

// Original live canvas animation for browsers without a working ImageDecoder,
// including iOS Safari and the iPhone home screen app.
export async function loadLiveWriteOn() {
  const { layers, master } = await loadLogoArtwork()
  const assets = prepareLogoPaint(layers, master)
  const surfaces = createPaintSurfaces()
  const buffer = document.createElement('canvas')

  return {
    drawLive: (ctx: CanvasRenderingContext2D, elapsed: number, settled = false) => {
      const canvas = ctx.canvas
      if (buffer.width !== canvas.width) buffer.width = canvas.width
      if (buffer.height !== canvas.height) buffer.height = canvas.height
      const painter = buffer.getContext('2d')
      if (!painter) throw new Error('Canvas unsupported')
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      painter.setTransform(dpr, 0, 0, dpr, 0, 0)
      painter.clearRect(0, 0, LOGO_WIDTH, LOGO_HEIGHT)
      if (settled) {
        painter.drawImage(assets.master, 0, 0, LOGO_WIDTH, LOGO_HEIGHT)
      } else {
        paintLogoFrame(painter, assets, surfaces, Math.min(elapsed, LOGO_ANIMATION_MS))
      }
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(buffer, 0, 0)
      ctx.restore()
    },
    close: () => {
      releaseLogoPaint(assets)
    },
  }
}
