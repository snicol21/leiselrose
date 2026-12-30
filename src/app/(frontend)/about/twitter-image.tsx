import { renderBrandOgImage } from '@/lib/og-card'

export const runtime = 'nodejs'
export const alt = 'Meet Leisel, the artist behind Leisel Rose'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image() {
  return renderBrandOgImage({ title: 'Meet Leisel, the artist behind Leisel Rose' })
}
