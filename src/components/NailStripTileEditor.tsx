'use client'

import { useMemo, useRef, useState } from 'react'
import { NailStripTileModal } from './NailStripTileModal'
import { NailStripTilePreview } from './NailStripTilePreview'
import {
  clampDetailStripTile,
  defaultDetailStripTiles,
  DETAIL_STRIP_TILE_MAX,
  parseDetailStripTiles,
  resolveDetailStripTilePhotoIndex,
  type DetailStripTile,
} from '@/lib/nail-strip-tiles'
import type { StudioPhoto } from '@/lib/studio-sets'

function cloneTiles(tiles: DetailStripTile[]): DetailStripTile[] {
  return tiles.map((tile) => ({ ...tile }))
}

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
  onSave: (tiles: DetailStripTile[]) => Promise<boolean> | boolean
}) {
  const [open, setOpen] = useState(false)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const baselineRef = useRef<DetailStripTile[] | null>(null)
  const tileOpenRef = useRef<DetailStripTile | null>(null)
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
    const next = editorTiles.filter((_, tileIndex) => tileIndex !== index)
    onTilesChange(next)
    if (editingIndex == null) return
    if (!next.length) {
      setEditingIndex(null)
      return
    }
    setEditingIndex(Math.min(index, next.length - 1))
    tileOpenRef.current = next[Math.min(index, next.length - 1)]
      ? { ...next[Math.min(index, next.length - 1)] }
      : null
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

  function openEditor() {
    if (!parseDetailStripTiles(tiles)?.length) {
      onTilesChange(editorTiles)
    }
    baselineRef.current = cloneTiles(editorTiles)
    setOpen(true)
  }

  function cancelEditor() {
    if (baselineRef.current) onTilesChange(cloneTiles(baselineRef.current))
    setEditingIndex(null)
    setOpen(false)
  }

  async function saveEditor() {
    const saved = await onSave(editorTiles)
    if (!saved) return
    baselineRef.current = cloneTiles(editorTiles)
    setEditingIndex(null)
    setOpen(false)
  }

  function openTile(index: number) {
    const current = editorTiles[index]
    tileOpenRef.current = current ? { ...current } : null
    setEditingIndex(index)
  }

  function closeTile() {
    setEditingIndex(null)
    tileOpenRef.current = null
  }

  function resetTile() {
    if (editingIndex == null || !tileOpenRef.current) return
    updateTile(editingIndex, tileOpenRef.current)
  }

  if (!stillPhotos.length) return null

  return (
    <div className="nail-strip-tile-editor">
      {open ? null : (
        <button className="btn btn-ghost" type="button" disabled={disabled} onClick={openEditor}>
          Edit tiles
        </button>
      )}

      {open ? (
        <div className="nail-strip-tile-panel stack">
          <p className="meta">Tap a nail to adjust it, then save the strip. This does not use AI.</p>
          <div className="nail-strip-tile-row" role="list" aria-label="Nail strip tiles">
            {editorTiles.map((tile, index) => {
              const photoIndex = resolveDetailStripTilePhotoIndex(
                tile,
                stillPhotos.map((photo) => ({ id: photo.id })),
              )
              const photo = stillPhotos[photoIndex] || stillPhotos[0]
              return (
                <button
                  key={`${tile.photoId || 'photo'}-${index}`}
                  className="nail-strip-tile-slot"
                  type="button"
                  role="listitem"
                  disabled={disabled}
                  aria-label={`Edit tile ${index + 1}`}
                  onClick={() => openTile(index)}
                >
                  {photo ? (
                    <NailStripTilePreview
                      photoUrl={photo.url}
                      tile={tile}
                      label={`Tile ${index + 1} preview`}
                      width={56}
                      height={72}
                    />
                  ) : null}
                </button>
              )
            })}
            {editorTiles.length < DETAIL_STRIP_TILE_MAX ? (
              <button
                className="nail-strip-tile-slot is-add"
                type="button"
                disabled={disabled}
                onClick={addTile}
              >
                + Add
              </button>
            ) : null}
          </div>
          <div className="chip-row nail-strip-tile-actions">
            <button
              className="btn btn-primary"
              type="button"
              disabled={disabled || !editorTiles.length}
              onClick={() => void saveEditor()}
            >
              Save strip
            </button>
            <button className="btn btn-ghost" type="button" disabled={disabled} onClick={cancelEditor}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {open && editingIndex != null ? (
        <NailStripTileModal
          photos={stillPhotos}
          tiles={editorTiles}
          index={editingIndex}
          disabled={disabled}
          onIndexChange={(nextIndex) => {
            const current = editorTiles[nextIndex]
            tileOpenRef.current = current ? { ...current } : null
            setEditingIndex(nextIndex)
          }}
          onTileChange={(next) => updateTile(editingIndex, next)}
          onRemove={() => removeTile(editingIndex)}
          onReset={resetTile}
          onDone={closeTile}
        />
      ) : null}
    </div>
  )
}
