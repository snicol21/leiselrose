import { renderBrandOgImage } from '@/lib/og-card'

export const runtime = 'nodejs'
export const alt = 'Leisel Rose lookbook'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image() {
  return renderBrandOgImage({ title: 'Finished sets from the Leisel Rose lookbook' })
}
