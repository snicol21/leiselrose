import { headers } from 'next/headers'
import { isPreviewImagePath } from './preview-path'

export async function isPreviewImageRequest(): Promise<boolean> {
  const headerStore = await headers()
  // The proxy always overwrites this header with the actual request pathname.
  const pathname = headerStore.get('x-leisel-pathname')
  return Boolean(pathname && isPreviewImagePath(pathname))
}
