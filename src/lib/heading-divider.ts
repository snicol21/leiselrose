export const HEADING_DIVIDER_VIEWBOX = '0 0 320 44'

export type HeadingDividerVariant = 'vine' | 'alt'

export const SWASH_PATH =
  'M6 31 C 28 14, 52 12, 74 24 C 90 33, 86 40, 104 28 C 122 16, 118 6, 138 14 C 154 20, 146 36, 166 28 C 196 16, 228 34, 262 20 C 286 10, 304 18, 314 24'
export const SWASH_LEAF_PATHS = [
  'M78 20 q9 -14 20 -7 q-9 12 -20 7z',
  'M248 26 q11 11 21 2 q-11 -10 -21 -2z',
] as const

export function sectionDividerVariantAt(index: number): HeadingDividerVariant {
  return index % 2 === 0 ? 'vine' : 'alt'
}
