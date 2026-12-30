export const HEADING_DIVIDER_VIEWBOX = '0 0 320 44'
export const HEADING_DIVIDER_QUERY = 'divider'

/** Change this constant, or pass ?divider=1|2|3, to preview a second divider. */
export const DEFAULT_ALT_DIVIDER: DividerCandidate = 1

export type DividerCandidate = 1 | 2 | 3
export type HeadingDividerVariant = 'vine' | 'alt'

export const RIBBON_LEFT_TAIL_PATH = 'M5 29 C 38 11, 72 37, 108 23'
export const RIBBON_LEFT_LOOP_PATH =
  'M108 23 C 90 7, 124 -1, 142 15 C 154 27, 130 41, 114 29 C 104 21, 122 9, 142 15'
export const RIBBON_RIGHT_LOOP_PATH =
  'M142 15 C 160 1, 196 7, 180 25 C 168 39, 146 35, 150 19 C 154 8, 174 11, 188 23'
export const RIBBON_KNOT_PATH = 'M141 17 c 5 3.5, 5.5 8.5, 0.5 12'
export const RIBBON_LEFT_TAIL_CURL_PATH = 'M136 29 c -2 6, 2 10, 8 8'
export const RIBBON_RIGHT_TAIL_CURL_PATH = 'M150 29 c 3 6, -1 11, -7 8'
export const RIBBON_RIGHT_TAIL_PATH = 'M188 23 C 226 37, 266 11, 315 27'

export const STITCH_PATHS = [
  'M8 27 l9 -3',
  'M24 23 l10 -2',
  'M41 21.5 l9 1',
  'M57 23 l10 2.5',
  'M74 26 l9 2',
  'M90 28 l10 0.5',
  'M107 27.5 l9 -2',
  'M123 24.5 l10 -2.5',
  'M140 21.5 l9 -1',
  'M156 21 l10 1.5',
  'M173 23.5 l9 2.5',
  'M189 26.5 l10 1',
  'M206 27 l9 -1.5',
  'M222 24.5 l10 -2.5',
  'M239 21.5 l9 -1',
  'M255 21 l10 1.5',
  'M272 23.5 l8 2',
] as const
export const STITCH_BUD_PATH =
  'M294 23 c-3.4 -2.6 -0.8 -6.8 2.6 -5 c4.2 1.8 2.4 7.6 -2.6 8.4 c-5.8 0.8 -8.4 -6.6 -4.2 -10 c5 -4.2 13.4 -0.8 12.6 6.6 c-0.8 7.4 -10 10 -14.2 5'

export const SWASH_PATH =
  'M6 31 C 28 14, 52 12, 74 24 C 90 33, 86 40, 104 28 C 122 16, 118 6, 138 14 C 154 20, 146 36, 166 28 C 196 16, 228 34, 262 20 C 286 10, 304 18, 314 24'
export const SWASH_LEAF_PATHS = [
  'M78 20 q9 -14 20 -7 q-9 12 -20 7z',
  'M248 26 q11 11 21 2 q-11 -10 -21 -2z',
] as const

export function parseDividerCandidate(value: string | null | undefined): DividerCandidate {
  if (value === '2') return 2
  if (value === '3') return 3
  if (value === '1') return 1
  return DEFAULT_ALT_DIVIDER
}

export function sectionDividerVariantAt(index: number): HeadingDividerVariant {
  return index % 2 === 0 ? 'vine' : 'alt'
}
