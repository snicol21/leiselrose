'use client'

import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { NailStripTilePreview } from './NailStripTilePreview'
import { ViewerCloseButton } from './ViewerCloseButton'
import { useDialogFocus } from './useDialogFocus'
import {
  clampDetailStripTile,
  DETAIL_STRIP_TILE_ZOOM_MAX,
  DETAIL_STRIP_TILE_ZOOM_MIN,
  resolveDetailStripTilePhotoIndex,
  rotateDetailStripTile,
  type DetailStripTile,
} from '@/lib/nail-strip-tiles'
import type { StudioPhoto } from '@/lib/studio-sets'

export function NailStripTileModal({
  photos,
  tiles,
  index,
  disabled = false,
  onIndexChange,
  onTileChange,
  onRemove,
  onReset,
  onDone,
}: {
  photos: StudioPhoto[]
  tiles: DetailStripTile[]
  index: number
  disabled?: boolean
  onIndexChange: (index: number) => void
  onTileChange: (tile: DetailStripTile) => void
  onRemove: () => void
  onReset: () => void
  onDone: () => void
}) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const tile = tiles[index]
  const photoIndex = tile
    ? resolveDetailStripTilePhotoIndex(
        tile,
        photos.map((photo) => ({ id: photo.id })),
      )
    : 0
  const photo = photos[photoIndex] || photos[0]

  useDialogFocus(true, closeRef, dialogRef)

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDone()
      if (event.key === 'ArrowRight') onIndexChange(Math.min(tiles.length - 1, index + 1))
      if (event.key === 'ArrowLeft') onIndexChange(Math.max(0, index - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [index, onDone, onIndexChange, tiles.length])

  if (typeof document === 'undefined' || !tile || !photo) return null

  return createPortal(
    <div className="nail-tile-modal" role="presentation">
      <button className="nail-tile-modal-backdrop" type="button" aria-label="Close tile editor" onClick={onDone} />
      <div
        ref={dialogRef}
        className="nail-tile-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="nail-tile-modal-head">
          <p className="nail-tile-modal-count" id={titleId}>
            Tile {index + 1} of {tiles.length}
          </p>
          <div className="nail-tile-modal-nav">
            <button
              className="btn btn-ghost"
              type="button"
              disabled={disabled || index <= 0}
              onClick={() => onIndexChange(Math.max(0, index - 1))}
            >
              Prev
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              disabled={disabled || index >= tiles.length - 1}
              onClick={() => onIndexChange(Math.min(tiles.length - 1, index + 1))}
            >
              Next
            </button>
            <ViewerCloseButton buttonRef={closeRef} label="Close tile editor" onClick={onDone} />
          </div>
        </div>

        <div className="nail-tile-modal-stage">
          <NailStripTilePreview
            photoUrl={photo.url}
            tile={tile}
            label={`Tile ${index + 1} preview. Drag to pan.`}
            width={240}
            height={304}
            interactive
            disabled={disabled}
            className="nail-tile-modal-preview"
            onTileChange={onTileChange}
          />
          <p className="meta nail-tile-modal-hint">Drag the nail to pan</p>
        </div>

        <div className="nail-tile-modal-controls">
          <div className="field">
            <label htmlFor="strip-tile-zoom">Zoom</label>
            <input
              id="strip-tile-zoom"
              type="range"
              min={DETAIL_STRIP_TILE_ZOOM_MIN}
              max={DETAIL_STRIP_TILE_ZOOM_MAX}
              step={0.01}
              value={tile.zoom}
              disabled={disabled}
              onChange={(event) => onTileChange(clampDetailStripTile({ ...tile, zoom: Number(event.target.value) }))}
            />
          </div>
          <div className="field">
            <label htmlFor="strip-tile-rotate">Rotate {Math.round(tile.rotation)} deg</label>
            <div className="nail-tile-rotate-row">
              <input
                id="strip-tile-rotate"
                type="range"
                min={-180}
                max={180}
                step={1}
                value={tile.rotation}
                disabled={disabled}
                onChange={(event) =>
                  onTileChange(clampDetailStripTile({ ...tile, rotation: Number(event.target.value) }))
                }
              />
              <button
                className="btn btn-ghost"
                type="button"
                disabled={disabled}
                onClick={() => onTileChange(rotateDetailStripTile(tile, 180))}
              >
                Flip 180°
              </button>
            </div>
          </div>
          <button className="btn btn-ghost nail-tile-reset" type="button" disabled={disabled} onClick={onReset}>
            Reset
          </button>
          {photos.length > 1 ? (
            <div className="nail-tile-photo-switch" role="group" aria-label="Photo">
              <p className="meta">Photo</p>
              <div className="chip-row">
                {photos.map((item, photoNumber) => {
                  const active = item.id === photo.id
                  return (
                    <button
                      key={item.id}
                      className={`chip${active ? ' is-active' : ''}`}
                      type="button"
                      aria-pressed={active}
                      disabled={disabled}
                      onClick={() =>
                        onTileChange(
                          clampDetailStripTile({
                            ...tile,
                            photoId: item.id,
                            photoIndex: photoNumber,
                          }),
                        )
                      }
                    >
                      Photo {photoNumber + 1}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>

        <div className="nail-tile-modal-foot">
          <button
            className="btn btn-ghost"
            type="button"
            disabled={disabled || tiles.length <= 1}
            onClick={onRemove}
          >
            Remove tile
          </button>
          <button className="btn btn-primary" type="button" disabled={disabled} onClick={onDone}>
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
