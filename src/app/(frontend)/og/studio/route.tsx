import { renderStudioOgImage } from '@/lib/og-card'

export const runtime = 'nodejs'

export async function GET() {
  return renderStudioOgImage()
}
