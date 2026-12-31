import { ABOUT_OG_TITLE } from '@/lib/about-copy'
import { renderBrandOgImage } from '@/lib/og-card'

export const runtime = 'nodejs'
export const alt = ABOUT_OG_TITLE
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image() {
  return renderBrandOgImage({ title: ABOUT_OG_TITLE })
}
