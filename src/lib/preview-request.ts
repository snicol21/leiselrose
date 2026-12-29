import { headers } from 'next/headers'
import { isPreviewImagePath } from './preview-path'

export async function isPreviewImageRequest(): Promise<boolean> {
  const headerStore = await headers()
  const candidates = [
    headerStore.get('next-url'),
    headerStore.get('x-url'),
    headerStore.get('x-invoke-path'),
    headerStore.get('x-matched-path'),
    headerStore.get('x-forwarded-uri'),
    headerStore.get('x-leisel-pathname'),
  ]
  return candidates.some((value) => Boolean(value && isPreviewImagePath(value)))
}
