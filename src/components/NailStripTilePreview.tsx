'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  detailStripTileCropPixels,
  panDetailStripTile,
  type DetailStripTile,
} from '@/lib/nail-strip-tiles'

function drawRoundedTile(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  tile: DetailStripTile,
  width: number,
  height: number,
) {
  ctx.fillStyle = '#0B0A0C'
  ctx.fillRect(0, 0, width, height)

  const { cropW, cropH } = detailStripTileCropPixels(
    tile,
    image.naturalWidth,
    image.naturalHeight,
    width,
    height,
  )
  const cx = tile.cx * image.naturalWidth
  const cy = tile.cy * image.naturalHeight
  const radius = Math.max(10, Math.round(Math.min(width, height) * 0.12))

  ctx.save()
  ctx.beginPath()
  ctx.moveTo(radius, 0)
  ctx.arcTo(width, 0, width, height, radius)
  ctx.arcTo(width, height, 0, height, radius)
  ctx.arcTo(0, height, 0, 0, radius)
  ctx.arcTo(0, 0, width, 0, radius)
  ctx.closePath()
  ctx.clip()
  ctx.translate(width / 2, height / 2)
  ctx.rotate((tile.rotation * Math.PI) / 180)
  ctx.drawImage(image, cx - cropW / 2, cy - cropH / 2, cropW, cropH, -width / 2, -height / 2, width, height)
  ctx.restore()

  const gradient = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.29,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.75,
  )
  gradient.addColorStop(0, 'rgba(11, 10, 12, 0)')
  gradient.addColorStop(0.58, 'rgba(11, 10, 12, 0)')
  gradient.addColorStop(1, 'rgba(11, 10, 12, 0.45)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
}

export function NailStripTilePreview({
  photoUrl,
  tile,
  label,
  width = 110,
  height = 140,
  interactive = false,
  disabled = false,
  className,
  onTileChange,
}: {
  photoUrl: string
  tile: DetailStripTile
  label: string
  width?: number
  height?: number
  interactive?: boolean
  disabled?: boolean
  className?: string
  onTileChange?: (tile: DetailStripTile) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const tileRef = useRef(tile)
  const dragRef = useRef<{ x: number; y: number } | null>(null)
  const [imageVersion, setImageVersion] = useState(0)

  useEffect(() => {
    tileRef.current = tile
  }, [tile])

  useEffect(() => {
    if (!photoUrl) return
    imageRef.current = null
    let cancelled = false
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => {
      if (cancelled) return
      imageRef.current = image
      setImageVersion((value) => value + 1)
    }
    image.src = photoUrl
    return () => {
      cancelled = true
    }
  }, [photoUrl])

  useEffect(() => {
    const canvas = canvasRef.current
    const image = imageRef.current
    if (!canvas || !image) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawRoundedTile(ctx, image, tile, width, height)
  }, [tile, width, height, imageVersion])

  function canvasPoint(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (!(rect.width > 0) || !(rect.height > 0)) return null
    return {
      x: ((event.clientX - rect.left) / rect.width) * width,
      y: ((event.clientY - rect.top) / rect.height) * height,
    }
  }

  return (
    <canvas
      ref={canvasRef}
      className={`nail-strip-tile-preview${interactive ? ' is-interactive' : ''}${className ? ` ${className}` : ''}`}
      width={width}
      height={height}
      aria-label={label}
      onPointerDown={
        interactive && !disabled
          ? (event) => {
              if (event.button !== 0 && event.pointerType === 'mouse') return
              const point = canvasPoint(event)
              if (!point) return
              event.preventDefault()
              event.currentTarget.setPointerCapture(event.pointerId)
              dragRef.current = point
            }
          : undefined
      }
      onPointerMove={
        interactive && !disabled
          ? (event) => {
              const last = dragRef.current
              const image = imageRef.current
              if (!last || !image || !onTileChange) return
              const point = canvasPoint(event)
              if (!point) return
              event.preventDefault()
              const next = panDetailStripTile(
                tileRef.current,
                { dx: point.x - last.x, dy: point.y - last.y },
                {
                  canvasWidth: width,
                  canvasHeight: height,
                  imageWidth: image.naturalWidth,
                  imageHeight: image.naturalHeight,
                },
              )
              dragRef.current = point
              tileRef.current = next
              onTileChange(next)
            }
          : undefined
      }
      onPointerUp={
        interactive
          ? (event) => {
              dragRef.current = null
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId)
              }
            }
          : undefined
      }
      onPointerCancel={
        interactive
          ? (event) => {
              dragRef.current = null
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId)
              }
            }
          : undefined
      }
    />
  )
}
