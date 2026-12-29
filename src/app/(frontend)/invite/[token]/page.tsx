import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { invitationPreviewMetadata } from '@/lib/og-share'

export const metadata: Metadata = invitationPreviewMetadata('/login')

export default function InvitePage() {
  redirect('/login')
}
