'use client'

import { useEffect, useRef } from 'react'
import type { DetailStripTile } from '@/lib/nail-strip-tiles'

export function NailStripTilePreview({
  photoUrl,
  tile,
  label,
}: {
  photoUrl: string
  tile: DetailStripTile
  label: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !photoUrl) return
    let cancelled = false
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => {
      if (cancelled || !canvasRef.current) return
      const width = 110
      const height = 140
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.fillStyle = '#0B0A0C'
      ctx.fillRect(0, 0, width, height)

      const minSide = Math.min(image.naturalWidth, image.naturalHeight)
      const cropH = Math.max(16, (tile.cropSize / Math.max(0.4, tile.zoom)) * minSide)
      const cropW = cropH * (width / height)
      const cx = tile.cx * image.naturalWidth
      const cy = tile.cy * image.naturalHeight

      ctx.save()
      ctx.beginPath()
      const radius = 14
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

      const gradient = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.29, width / 2, height / 2, Math.max(width, height) * 0.75)
      gradient.addColorStop(0, 'rgba(11, 10, 12, 0)')
      gradient.addColorStop(0.58, 'rgba(11, 10, 12, 0)')
      gradient.addColorStop(1, 'rgba(11, 10, 12, 0.45)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, width, height)
    }
    image.src = photoUrl
    return () => {
      cancelled = true
    }
  }, [photoUrl, tile])

  return <canvas ref={canvasRef} className="nail-strip-tile-preview" width={110} height={140} aria-label={label} />
}
