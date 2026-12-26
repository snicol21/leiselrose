import { STRIP_TILE_COUNT, stripLayout } from './nail-strip'

export type NailStripSlice = {
  index: number
  x: number
  y: number
  width: number
  height: number
}

export function parseStripSlices(value: unknown): NailStripSlice[] | null {
  if (!Array.isArray(value) || value.length === 0) return null
  const slices: NailStripSlice[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') return null
    const slice = item as Record<string, unknown>
    const index = Number(slice.index)
    const x = Number(slice.x)
    const y = Number(slice.y)
    const width = Number(slice.width)
    const height = Number(slice.height)
    if (![index, x, y, width, height].every((part) => Number.isFinite(part))) return null
    if (width <= 0 || height <= 0) return null
    slices.push({ index, x, y, width, height })
  }
  return slices.length ? slices : null
}

export function inferStripTileCount(naturalWidth: number, naturalHeight: number): number {
  if (!(naturalWidth > 0) || !(naturalHeight > 0)) return STRIP_TILE_COUNT

  for (let count = 1; count <= 10; count += 1) {
    const layout = stripLayout(count)
    const scale = naturalHeight / layout.height
    if (!(scale > 0)) continue
    if (Math.abs(naturalWidth - layout.width * scale) <= Math.max(2, naturalWidth * 0.012)) {
      return count
    }
  }

  const guessed = Math.round(naturalWidth / naturalHeight)
  if (!Number.isFinite(guessed) || guessed < 1) return STRIP_TILE_COUNT
  return Math.max(1, Math.min(10, guessed))
}

function layoutMatches(naturalWidth: number, naturalHeight: number, count: number): boolean {
  const layout = stripLayout(count)
  const scale = naturalHeight / layout.height
  return scale > 0 && Math.abs(naturalWidth - layout.width * scale) <= Math.max(2, naturalWidth * 0.012)
}

export function nailStripSlices(naturalWidth: number, naturalHeight: number): NailStripSlice[] {
  const count = inferStripTileCount(naturalWidth, naturalHeight)
  if (layoutMatches(naturalWidth, naturalHeight, count)) {
    const layout = stripLayout(count)
    return layout.tiles.map((tile, index) => ({
      index,
      x: tile.x / layout.width,
      y: tile.y / layout.height,
      width: tile.width / layout.width,
      height: tile.height / layout.height,
    }))
  }

  const insetX = Math.min(0.02, 0.08 / count)
  const insetY = 0.04
  const slot = 1 / count
  return Array.from({ length: count }, (_, index) => ({
    index,
    x: index * slot + insetX,
    y: insetY,
    width: slot - insetX * 2,
    height: 1 - insetY * 2,
  }))
}

export function nailSliceStyle(slice: NailStripSlice): {
  width: string
  height: string
  left: string
  top: string
} {
  return {
    width: `${100 / slice.width}%`,
    height: `${100 / slice.height}%`,
    left: `${(-slice.x / slice.width) * 100}%`,
    top: `${(-slice.y / slice.height) * 100}%`,
  }
}
