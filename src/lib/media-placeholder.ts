import sharp from 'sharp'

export { isBlurDataURL, isDominantColor } from './media-placeholder-shared'

export const PLACEHOLDER_MAX_EDGE = 20
const PLACEHOLDER_WEBP_QUALITY = 42
export const MEDIA_PLACEHOLDER_CONTEXT_KEY = 'skipMediaPlaceholder'

export type MediaPlaceholder = {
  blurDataURL: string
  dominantColor: string
}

function channelHex(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0')
}

export function dominantColorFromRgb(color: { r: number; g: number; b: number }): string {
  return `#${channelHex(color.r)}${channelHex(color.g)}${channelHex(color.b)}`.toUpperCase()
}

export async function generateMediaPlaceholder(input: Buffer): Promise<MediaPlaceholder> {
  if (!input.byteLength) {
    throw new Error('Cannot build a placeholder from an empty file.')
  }

  const image = sharp(input, { failOn: 'none', animated: false }).rotate()
  const stats = await image.clone().stats()
  const blurBuffer = await image
    .clone()
    .resize(PLACEHOLDER_MAX_EDGE, PLACEHOLDER_MAX_EDGE, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .blur(1.1)
    .webp({ quality: PLACEHOLDER_WEBP_QUALITY })
    .toBuffer()

  return {
    blurDataURL: `data:image/webp;base64,${blurBuffer.toString('base64')}`,
    dominantColor: dominantColorFromRgb(stats.dominant),
  }
}
