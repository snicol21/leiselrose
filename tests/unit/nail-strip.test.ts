import { describe, expect, it } from 'vitest'
import {
  applyNudge,
  cleanDetection,
  geometricNailCenter,
  includedTiles,
  isLikelySkin,
  nailAxisAngle,
  nailCropSize,
  nextNudge,
  pickBestHandIndex,
  refineNailPlate,
  snapNailCenter,
  stripLayout,
  tilesFromHand,
  uprightRotation,
  type Landmark,
  type NailTile,
  type PixelBuffer,
} from '../../src/lib/nail-strip'

function makeHand(overrides: Partial<Record<number, Landmark>> = {}): Landmark[] {
  const landmarks: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, visibility: 0.99 }))
  const fingers = [
    [3, 4, 0.28, 0.62, 0.22, 0.5],
    [7, 8, 0.4, 0.38, 0.4, 0.22],
    [11, 12, 0.5, 0.34, 0.5, 0.16],
    [15, 16, 0.6, 0.38, 0.6, 0.22],
    [19, 20, 0.7, 0.44, 0.74, 0.3],
  ] as const
  for (const [dip, tip, dx, dy, tx, ty] of fingers) {
    landmarks[dip] = { x: dx, y: dy, visibility: 0.99 }
    landmarks[tip] = { x: tx, y: ty, visibility: 0.99 }
  }
  for (const [index, value] of Object.entries(overrides)) {
    landmarks[Number(index)] = value as Landmark
  }
  return landmarks
}

function solidBuffer(width: number, height: number, color: [number, number, number]): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = color[0]
    data[i * 4 + 1] = color[1]
    data[i * 4 + 2] = color[2]
    data[i * 4 + 3] = 255
  }
  return { width, height, data }
}

describe('nail strip geometry', () => {
  it('measures DIP to TIP axis angle and upright rotation', () => {
    const dip = { x: 10, y: 40 }
    const tip = { x: 10, y: 10 }
    const angle = nailAxisAngle(dip, tip)
    expect(angle).toBeCloseTo(-Math.PI / 2, 5)
    expect(uprightRotation(angle)).toBeCloseTo(0, 5)

    const sideways = nailAxisAngle({ x: 0, y: 0 }, { x: 10, y: 0 })
    expect(sideways).toBeCloseTo(0, 5)
    expect(uprightRotation(sideways)).toBeCloseTo(-Math.PI / 2, 5)
  })

  it('sizes the crop from nail length and keeps a usable minimum', () => {
    const crop = nailCropSize({ x: 0, y: 40 }, { x: 0, y: 10 }, 1000)
    expect(crop).toBeGreaterThanOrEqual(70)
    expect(crop).toBeLessThan(280)
    expect(nailCropSize({ x: 0, y: 1 }, { x: 0, y: 0 }, 200)).toBeGreaterThanOrEqual(14)
  })

  it('places the geometric center closer to the fingertip', () => {
    const center = geometricNailCenter({ x: 0, y: 100 }, { x: 0, y: 0 })
    expect(center.x).toBe(0)
    expect(center.y).toBeCloseTo(22, 5)
  })

  it('builds five upright tiles from a full hand and prefers the clearer hand', () => {
    const tiles = tilesFromHand(makeHand(), 1000, 1000)
    expect(tiles).toHaveLength(5)
    expect(tiles.map((tile) => tile.finger)).toEqual(['thumb', 'index', 'middle', 'ring', 'pinky'])
    expect(cleanDetection(tiles)).toBe(true)
    expect(tiles[1]?.rotation).toBeCloseTo(0, 1)

    const weak = makeHand({
      8: { x: 0.4, y: 0.22, visibility: 0.1 },
      12: { x: 0.5, y: 0.16, visibility: 0.1 },
      16: { x: 0.6, y: 0.22, visibility: 0.1 },
    })
    expect(pickBestHandIndex([weak, makeHand()], 1000, 1000)).toBe(1)
    expect(pickBestHandIndex([[]], 1000, 1000)).toBe(-1)

    const zeroVisibility = makeHand().map((point) => ({ ...point, visibility: 0 }))
    expect(tilesFromHand(zeroVisibility, 1000, 1000)).toHaveLength(5)
  })

  it('snaps the crop center toward a non-skin nail plate', () => {
    const buffer = solidBuffer(80, 80, [196, 142, 118])
    for (let y = 18; y <= 38; y += 1) {
      for (let x = 30; x <= 50; x += 1) {
        const index = (y * 80 + x) * 4
        buffer.data[index] = 220
        buffer.data[index + 1] = 40
        buffer.data[index + 2] = 70
      }
    }
    expect(isLikelySkin(196, 142, 118)).toBe(true)
    expect(isLikelySkin(220, 40, 70)).toBe(false)
    const snapped = snapNailCenter(buffer, { x: 40, y: 48 }, { x: 40, y: 28 }, 36)
    expect(snapped.x).toBeGreaterThan(34)
    expect(snapped.x).toBeLessThan(46)
    expect(snapped.y).toBeGreaterThan(20)
    expect(snapped.y).toBeLessThan(40)
  })

  it('recenters an off-axis nail plate after upright sampling', () => {
    const buffer = solidBuffer(120, 120, [196, 142, 118])
    for (let y = 44; y <= 68; y += 1) {
      for (let x = 58; x <= 82; x += 1) {
        const index = (y * 120 + x) * 4
        buffer.data[index] = 36
        buffer.data[index + 1] = 28
        buffer.data[index + 2] = 92
      }
    }
    const dip = { x: 40, y: 60 }
    const tip = { x: 96, y: 60 }
    const refined = refineNailPlate(buffer, dip, tip, 52, 'index')
    expect(refined.clearPlate).toBe(true)
    expect(refined.center.x).toBeGreaterThan(62)
    expect(refined.center.x).toBeLessThan(80)
    expect(refined.center.y).toBeGreaterThan(48)
    expect(refined.center.y).toBeLessThan(64)
    expect(Math.abs(refined.center.y - 60)).toBeLessThan(8)
  })

  it('skips a mostly skin side-view tile with no clear nail plate', () => {
    const buffer = solidBuffer(90, 90, [196, 142, 118])
    const refined = refineNailPlate(buffer, { x: 45, y: 62 }, { x: 45, y: 28 }, 40, 'thumb')
    expect(refined.clearPlate).toBe(false)
    const tiles = tilesFromHand(makeHand(), 90, 90, buffer)
    expect(tiles.length).toBeGreaterThan(0)
    expect(tiles.every((tile) => tile.skipped)).toBe(true)
  })

  it('clamps nail plate shifts so the crop cannot drift onto a neighbor', () => {
    const buffer = solidBuffer(100, 100, [196, 142, 118])
    for (let y = 8; y <= 22; y += 1) {
      for (let x = 8; x <= 22; x += 1) {
        const index = (y * 100 + x) * 4
        buffer.data[index] = 20
        buffer.data[index + 1] = 180
        buffer.data[index + 2] = 70
      }
    }
    const fallback = { x: 50, y: 50 }
    const refined = refineNailPlate(buffer, { x: 50, y: 70 }, { x: 50, y: 44 }, 36, 'middle')
    const shift = Math.hypot(refined.center.x - fallback.x, refined.center.y - fallback.y)
    expect(shift).toBeLessThanOrEqual(36 * 0.3 + 8)
  })

  it('applies nudge offsets and zoom without leaving the allowed range', () => {
    const moved = applyNudge({ x: 50, y: 50 }, 40, { dx: 6, dy: -4, zoom: 1.2 })
    expect(moved.center).toEqual({ x: 56, y: 46 })
    expect(moved.cropSize).toBeCloseTo(40 / 1.2, 5)
    expect(nextNudge({ dx: 0, dy: 0, zoom: 1 }, 'in', 40).zoom).toBeGreaterThan(1)
    expect(nextNudge({ dx: 0, dy: 0, zoom: 1.45 }, 'in', 40).zoom).toBe(1.45)
  })

  it('lays out a Gloss Noir strip with even tiles and hairline gaps', () => {
    const layout = stripLayout(5)
    expect(layout.width).toBe(16 * 2 + 5 * 220 + 4 * 10)
    expect(layout.height).toBe(16 * 2 + 280)
    expect(layout.tiles).toHaveLength(5)
    expect(layout.tiles[1]?.x).toBe(layout.tiles[0]!.x + 220 + 10)
    expect(layout.radius).toBe(22)
  })

  it('omits skipped nails from the rendered tile list', () => {
    const tiles = tilesFromHand(makeHand(), 800, 800).map((tile, index) =>
      index === 0 ? { ...tile, skipped: true } : tile,
    ) as NailTile[]
    expect(includedTiles(tiles)).toHaveLength(4)
    expect(cleanDetection(tiles)).toBe(true)
  })
})
