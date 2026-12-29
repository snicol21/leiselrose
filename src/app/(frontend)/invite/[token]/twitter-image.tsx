import { renderInvitationOgImage } from '@/lib/og-card'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const alt = 'Leisel Rose invitation'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function InviteTwitterImage() {
  return renderInvitationOgImage()
}
