'use client'

import { useMemo, useState } from 'react'
import { NailStripTilePreview } from './NailStripTilePreview'
import {
  clampDetailStripTile,
  defaultDetailStripTiles,
  DETAIL_STRIP_TILE_MAX,
  DETAIL_STRIP_TILE_ROTATE_STEP,
  nudgeDetailStripTile,
  parseDetailStripTiles,
  resolveDetailStripTilePhotoIndex,
  rotateDetailStripTile,
  zoomDetailStripTile,
  type DetailStripTile,
} from '@/lib/nail-strip-tiles'
import type { StudioPhoto } from '@/lib/studio-sets'

export function NailStripTileEditor({
  photos,
  tiles,
  disabled = false,
  onTilesChange,
  onSave,
}: {
  photos: StudioPhoto[]
  tiles: DetailStripTile[] | null
  disabled?: boolean
  onTilesChange: (tiles: DetailStripTile[]) => void
  onSave: (tiles: DetailStripTile[]) => Promise<void> | void
}) {
  const [open, setOpen] = useState(false)
  const stillPhotos = photos
  const editorTiles = useMemo(() => {
    const saved = parseDetailStripTiles(tiles)
    if (saved?.length) return saved
    return defaultDetailStripTiles(stillPhotos.map((photo) => ({ id: photo.id })))
  }, [tiles, stillPhotos])

  function updateTile(index: number, next: DetailStripTile) {
    const copy = editorTiles.map((tile, tileIndex) => (tileIndex === index ? clampDetailStripTile(next) : tile))
    onTilesChange(copy)
  }

  function removeTile(index: number) {
    if (editorTiles.length <= 1) return
    onTilesChange(editorTiles.filter((_, tileIndex) => tileIndex !== index))
  }

  function addTile() {
    if (editorTiles.length >= DETAIL_STRIP_TILE_MAX) return
    const photo = stillPhotos[0]
    if (!photo) return
    const fallback = defaultDetailStripTiles(stillPhotos.map((item) => ({ id: item.id })))[0]
    onTilesChange([
      ...editorTiles,
      clampDetailStripTile({
        photoIndex: 0,
        photoId: photo.id,
        cx: fallback?.cx ?? 0.5,
        cy: fallback?.cy ?? 0.5,
        cropSize: fallback?.cropSize ?? 0.28,
        zoom: 1,
        rotation: 0,
      }),
    ])
  }

  if (!stillPhotos.length) return null

  return (
    <div className="nail-strip-tile-editor">
      <button
        className="btn btn-ghost"
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => {
          if (!open && !parseDetailStripTiles(tiles)?.length) {
            onTilesChange(editorTiles)
          }
          setOpen((value) => !value)
        }}
      >
        {open ? 'Hide tile editor' : 'Edit tiles'}
      </button>

      {open ? (
        <div className="nail-strip-tile-panel stack">
          <p className="meta">Adjust each close-up, then save the strip. This does not use AI.</p>
          {editorTiles.map((tile, index) => {
            const photoIndex = resolveDetailStripTilePhotoIndex(
              tile,
              stillPhotos.map((photo) => ({ id: photo.id })),
            )
            const photo = stillPhotos[photoIndex] || stillPhotos[0]
            return (
              <article className="nail-strip-tile" key={`${tile.photoId || 'photo'}-${index}`}>
                <div className="nail-strip-tile-head">
                  <p className="meta">Tile {index + 1}</p>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    disabled={disabled || editorTiles.length <= 1}
                    onClick={() => removeTile(index)}
                  >
                    Remove tile
                  </button>
                </div>
                {photo ? (
                  <NailStripTilePreview photoUrl={photo.url} tile={tile} label={`Tile ${index + 1} preview`} />
                ) : null}
                {stillPhotos.length > 1 ? (
                  <div className="field">
                    <label htmlFor={`strip-tile-photo-${index}`}>Photo</label>
                    <select
                      id={`strip-tile-photo-${index}`}
                      value={String(photo?.id || '')}
                      disabled={disabled}
                      onChange={(event) => {
                        const nextId = Number(event.target.value)
                        const nextIndex = stillPhotos.findIndex((item) => item.id === nextId)
                        updateTile(index, {
                          ...tile,
                          photoId: nextId,
                          photoIndex: nextIndex >= 0 ? nextIndex : 0,
                        })
                      }}
                    >
                      {stillPhotos.map((item, photoNumber) => (
                        <option key={item.id} value={String(item.id)}>
                          Photo {photoNumber + 1}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                <div className="nail-nudge">
                  <button className="btn btn-ghost" type="button" disabled={disabled} onClick={() => updateTile(index, nudgeDetailStripTile(tile, 'left'))}>
                    Left
                  </button>
                  <button className="btn btn-ghost" type="button" disabled={disabled} onClick={() => updateTile(index, nudgeDetailStripTile(tile, 'right'))}>
                    Right
                  </button>
                  <button className="btn btn-ghost" type="button" disabled={disabled} onClick={() => updateTile(index, nudgeDetailStripTile(tile, 'up'))}>
                    Up
                  </button>
                  <button className="btn btn-ghost" type="button" disabled={disabled} onClick={() => updateTile(index, nudgeDetailStripTile(tile, 'down'))}>
                    Down
                  </button>
                </div>
                <div className="nail-nudge-zoom">
                  <button className="btn btn-ghost" type="button" disabled={disabled} onClick={() => updateTile(index, zoomDetailStripTile(tile, 'in'))}>
                    Zoom tighter
                  </button>
                  <button className="btn btn-ghost" type="button" disabled={disabled} onClick={() => updateTile(index, zoomDetailStripTile(tile, 'out'))}>
                    Zoom wider
                  </button>
                </div>
                <div className="nail-nudge-zoom">
                  <button className="btn btn-ghost" type="button" disabled={disabled} onClick={() => updateTile(index, rotateDetailStripTile(tile, -DETAIL_STRIP_TILE_ROTATE_STEP))}>
                    Rotate -15
                  </button>
                  <button className="btn btn-ghost" type="button" disabled={disabled} onClick={() => updateTile(index, rotateDetailStripTile(tile, DETAIL_STRIP_TILE_ROTATE_STEP))}>
                    Rotate +15
                  </button>
                </div>
                <div className="field">
                  <label htmlFor={`strip-tile-rotate-${index}`}>Rotation {Math.round(tile.rotation)} deg</label>
                  <input
                    id={`strip-tile-rotate-${index}`}
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={tile.rotation}
                    disabled={disabled}
                    onChange={(event) => updateTile(index, { ...tile, rotation: Number(event.target.value) })}
                  />
                </div>
                <button
                  className="btn btn-ghost"
                  type="button"
                  disabled={disabled}
                  onClick={() => updateTile(index, rotateDetailStripTile(tile, 180))}
                >
                  Flip 180
                </button>
              </article>
            )
          })}
          <div className="chip-row">
            <button
              className="btn btn-ghost"
              type="button"
              disabled={disabled || editorTiles.length >= DETAIL_STRIP_TILE_MAX}
              onClick={addTile}
            >
              Add tile
            </button>
            <button className="btn btn-primary" type="button" disabled={disabled || !editorTiles.length} onClick={() => void onSave(editorTiles)}>
              Save strip
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
