import type { MetadataRoute } from 'next'
import { LEGAL_POLICY_PATHS } from '@/lib/legal-policy'
import { absoluteUrl } from '@/lib/site'

const PUBLIC_PATHS = [
  '/',
  '/lookbook',
  '/about',
  '/login',
  LEGAL_POLICY_PATHS.privacy,
  LEGAL_POLICY_PATHS.sms,
  LEGAL_POLICY_PATHS.terms,
] as const

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((path) => ({
    url: absoluteUrl(path),
  }))
}
