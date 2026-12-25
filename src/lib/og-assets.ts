import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { absoluteUrl } from './site'

export const OG_SIZE = { width: 1200, height: 630 } as const
export const OG_BLACK = '#0B0A0C'
export const OG_WHITE = '#FFFFFF'
export const OG_PEACH = '#F4B2A1'

let wordmarkSrcPromise: Promise<string> | null = null

export async function wordmarkSrc(): Promise<string> {
  if (!wordmarkSrcPromise) {
    wordmarkSrcPromise = readFile(join(process.cwd(), 'public/brand/leisel-rose-wordmark.png'), 'base64').then(
      (data) => `data:image/png;base64,${data}`,
    )
  }
  return wordmarkSrcPromise
}

export async function fetchImageDataUrl(url: string | null | undefined, timeoutMs = 4000): Promise<string | null> {
  if (!url) return null
  const absolute = absoluteUrl(url)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(absolute, { signal: controller.signal, cache: 'force-cache' })
    if (!response.ok) return null
    const contentType = response.headers.get('content-type') || 'image/jpeg'
    if (!contentType.startsWith('image/')) return null
    const buffer = Buffer.from(await response.arrayBuffer())
    if (!buffer.length || buffer.length > 4_500_000) return null
    return `data:${contentType.split(';')[0]};base64,${buffer.toString('base64')}`
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
