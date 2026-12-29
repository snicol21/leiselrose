import { renderInvitationOgImage } from '@/lib/og-card'

export const runtime = 'nodejs'
export const alt = "You're invited to Leisel Rose"
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function TwitterImage() {
  return renderInvitationOgImage()
}
