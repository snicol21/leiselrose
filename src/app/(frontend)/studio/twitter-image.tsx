import { renderStudioOgImage } from '@/lib/og-card'

export const runtime = 'nodejs'
export const alt = 'Leisel Rose studio'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function TwitterImage() {
  return renderStudioOgImage()
}
