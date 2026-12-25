import {
  STRIP_BACKGROUND,
  STRIP_DIVIDER,
  applyNudge,
  includedTiles,
  stripLayout,
  type NailTile,
} from './nail-strip'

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

export function renderNailStrip(
  canvas: HTMLCanvasElement,
  image: CanvasImageSource,
  tiles: NailTile[],
): boolean {
  const visible = includedTiles(tiles)
  if (!visible.length) return false
  const layout = stripLayout(visible.length)
  canvas.width = layout.width
  canvas.height = layout.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return false

  ctx.clearRect(0, 0, layout.width, layout.height)
  roundRect(ctx, 0, 0, layout.width, layout.height, layout.radius)
  ctx.fillStyle = STRIP_BACKGROUND
  ctx.fill()

  visible.forEach((tile, index) => {
    const slot = layout.tiles[index]
    if (!slot) return
    const adjusted = applyNudge(tile.center, tile.cropSize, tile.nudge)
    ctx.save()
    roundRect(ctx, slot.x, slot.y, slot.width, slot.height, layout.tileRadius)
    ctx.clip()
    ctx.fillStyle = STRIP_BACKGROUND
    ctx.fillRect(slot.x, slot.y, slot.width, slot.height)
    ctx.translate(slot.x + slot.width / 2, slot.y + slot.height / 2)
    ctx.rotate(tile.rotation)
    const scale = Math.max(slot.width, slot.height) / adjusted.cropSize
    ctx.scale(scale, scale)
    ctx.drawImage(image, -adjusted.center.x, -adjusted.center.y)
    ctx.restore()

    if (index < visible.length - 1) {
      const dividerX = slot.x + slot.width + layout.gap / 2
      ctx.save()
      ctx.strokeStyle = STRIP_DIVIDER
      ctx.globalAlpha = 0.42
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(dividerX, layout.padding + 10)
      ctx.lineTo(dividerX, layout.height - layout.padding - 10)
      ctx.stroke()
      ctx.restore()
    }
  })

  return true
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png')
  })
}
