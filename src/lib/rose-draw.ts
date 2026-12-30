export const WELCOME_STROKE_SESSION_KEY = 'lr-welcome-stroke'
export const FOOTER_SIGNOFF_SESSION_KEY = 'lr-footer-signoff'
export const RECEIPT_THANKS_SESSION_KEY = 'lr-receipt-thanks'
export const INVITE_WELCOME_SESSION_KEY = 'lr-invite-welcome'

export const SPIRAL_ROSE_PATH =
  'M30 30 c-4 -3 -1 -8 3 -6 c5 2 3 9 -3 10 c-7 1 -10 -8 -5 -12 c6 -5 16 -1 15 8 c-1 9 -12 12 -17 6'

export const EMPTY_NAIL_PATH = 'M38 58 C38 40, 43 26, 50 26 C57 26, 62 40, 62 58 C62 65, 38 65, 38 58z'
export const EMPTY_FINGER_PATH = 'M30 108 V52 a20 20 0 0 1 40 0 V108'
export const EMPTY_NAIL_ROSE_TRANSFORM = 'translate(50 44) scale(.42) translate(-30 -28)'

export const VINE_STEM_PATH = 'M4 26 C 60 6, 100 42, 160 24 S 250 8, 290 24'
export const VINE_LEAF_PATHS = [
  'M70 20 q8 -13 19 -7 q-8 11 -19 7z',
  'M128 30 q10 10 20 2 q-10 -9 -20 -2z',
  'M210 16 q8 -12 19 -6 q-8 10 -19 6z',
] as const
export const VINE_ROSE_PATH =
  'M300 24 c-4 -3 -1 -8 3 -6 c5 2 3 9 -3 10 c-7 1 -10 -8 -5 -12 c6 -5 16 -1 15 8 c-1 9 -12 12 -17 6'

export const BLOOM_STEM_PATH = 'M30 66 C 30 56, 29 48, 30 40'
export const BLOOM_LEAF_PATH = 'M30 54 q-9 -2 -12 -9 q9 0 12 9z'

export const RECEIPT_UNDERLINE_PATH = 'M4 8 C 60 2, 140 14, 236 5'
export const WELCOME_STROKE_PATH =
  'M6 18 C 70 6, 150 26, 230 12 C 255 8, 275 10, 290 16 c4 2 2 7 -3 5 c-5 -2 -2 -10 6 -9'

export const CORNER_CURL_PATH = 'M4 22 C4 10, 10 4, 22 4 M10 22 c0 -6 3 -9 8 -8'

export const LOADER_STEM_PATH = 'M30 41 C 30 50, 29 58, 30 66'
export const LOADER_LEAF_PATH = 'M30 54 q-9 -2 -12 -9 q9 0 12 9z'

export const SAVED_CHECK_PATH = 'M7 15 l5 5 l10 -11'
export const SAVED_LEAF_PATH = 'M22 9 q4 -6 7 -4 q-2 5 -7 4z'

export const INVITE_RIBBON_PATH =
  'M6 14 C 56 4, 106 22, 156 10 c10 -3 16 4 8 8 c-8 4 -12 -6 -2 -9'
export const OTP_VINE_PATH = 'M4 16 C 60 4, 100 28, 160 16 S 250 4, 300 16'
export const CROSS_STEM_A = 'M24 78 C 40 58, 60 46, 76 26'
export const CROSS_STEM_B = 'M76 78 C 60 58, 40 46, 24 26'
export const CROSS_LEAF_A = 'M62 46 q8 -4 12 2 q-8 4 -12 -2z'
export const CROSS_LEAF_B = 'M38 46 q-8 -4 -12 2 q8 4 12 -2z'
export const CHIP_SWOOSH_PATH = 'M3 5 C 18 1, 36 8, 57 3'
export const TAG_SPARKLE_PATH = 'M0 -6 V6 M-6 0 H6'
export const NAIL_CRACK_PATH = 'M47 28 l4 7 l-4 5 l5 8'
export const TODAY_CIRCLE_PATH = 'M22 4 C 36 3, 41 15, 35 24 C 27 33, 6 31, 4 18 C 3 9, 12 3, 25 5'
const FEATURED_SPARKLE_TAGS = ['Gel-X', '3D', 'Y2K', 'BIAB'] as const
const CLIENT_BUD_STORAGE_PREFIX = 'lr-client-bud-'
const CLIENT_BUD_WINDOW_MS = 14 * 24 * 60 * 60 * 1000

export const FOOTER_HEART_PATH =
  'M12 20.4 10.6 19C6.4 15.2 3.6 12.7 3.6 9.5 3.6 7 5.5 5.1 8 5.1c1.4 0 2.8.7 3.6 1.7C12.4 5.8 13.8 5.1 15.2 5.1c2.5 0 4.4 1.9 4.4 4.4 0 3.2-2.8 5.7-7 9.5L12 20.4Z'

export function prefersReducedMotion(media: Pick<MediaQueryList, 'matches'> | null | undefined): boolean {
  return Boolean(media?.matches)
}

export function shouldPlayDraw(options: { reducedMotion: boolean }): boolean {
  return !options.reducedMotion
}

export function shouldPlayWelcomeStroke(options: { reducedMotion: boolean; seenInSession: boolean }): boolean {
  if (options.reducedMotion) return false
  return !options.seenInSession
}

export function readSessionFlag(key: string, storage?: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return storage?.getItem(key) === '1'
  } catch {
    return false
  }
}

export function writeSessionFlag(key: string, storage?: Pick<Storage, 'setItem'> | null): void {
  try {
    storage?.setItem(key, '1')
  } catch {
    // Private mode can block sessionStorage. The stroke still plays for this view.
  }
}

export function scrollProgress(scrollY: number, scrollHeight: number, clientHeight: number): number {
  const max = Math.max(0, scrollHeight - clientHeight)
  if (max <= 0) return 0
  return Math.min(1, Math.max(0, scrollY / max))
}

export function isStudioPath(pathname: string | null | undefined): boolean {
  return Boolean(pathname && (pathname === '/studio' || pathname.startsWith('/studio/')))
}

export function isSuccessToastMessage(message: string): boolean {
  return !/could not|try again|declined|copy this/i.test(message)
}

export function isFeaturedSparkleTag(label: string): boolean {
  return FEATURED_SPARKLE_TAGS.some((tag) => tag.toLowerCase() === label.trim().toLowerCase())
}

export function isRecentClient(createdAt: string | null | undefined, now = Date.now()): boolean {
  if (!createdAt) return false
  const created = new Date(createdAt).getTime()
  if (Number.isNaN(created)) return false
  return now - created <= CLIENT_BUD_WINDOW_MS && now - created >= 0
}

export function clientBudStorageKey(clientId: number | string): string {
  return `${CLIENT_BUD_STORAGE_PREFIX}${clientId}`
}

export function isSameLocalDay(value: string | Date, now = new Date()): boolean {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return false
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}

export function highestMonthKey(months: Array<{ key: string; receivedCents: number }>): string | null {
  if (!months.length) return null
  return months.reduce((best, month) => (month.receivedCents > best.receivedCents ? month : best)).key
}

export function uploadProgressRatio(completed: number, total: number, fileRatio = 0): number {
  if (total <= 0) return 0
  const clampedFile = Math.min(1, Math.max(0, fileRatio))
  return Math.min(1, Math.max(0, (completed + clampedFile) / total))
}
