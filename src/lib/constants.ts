export const STUDIO_NAME = 'Leisel Rose'

export const SHAPES = ['Almond', 'Coffin', 'Square', 'Stiletto', 'Round', 'Oval'] as const
export const LENGTHS = ['Short', 'Medium', 'Long'] as const
export const TECHNIQUES = ['Gel-X', 'Builder Gel', 'Gel Polish', 'Nail Art'] as const

export const NAIL_SET_TAGS = [
  'holiday',
  'christmas',
  'halloween',
  'valentines',
  'spring',
  'summer',
  'fall',
  'winter',
  'french',
  'chrome',
  'floral',
  '3d-art',
  'cat-eye',
  'glitter',
  'minimal',
  'bridal',
  'pastel',
  'bold',
] as const

export const SEASONAL_TAGS = [
  'holiday',
  'christmas',
  'halloween',
  'valentines',
  'spring',
  'summer',
  'fall',
  'winter',
] as const

export const NAIL_SET_TAG_LABELS: Record<(typeof NAIL_SET_TAGS)[number], string> = {
  holiday: 'Holiday',
  christmas: 'Christmas',
  halloween: 'Halloween',
  valentines: "Valentine's",
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
  winter: 'Winter',
  french: 'French',
  chrome: 'Chrome',
  floral: 'Floral',
  '3d-art': '3D art',
  'cat-eye': 'Cat eye',
  glitter: 'Glitter',
  minimal: 'Minimal',
  bridal: 'Bridal',
  pastel: 'Pastel',
  bold: 'Bold',
}

export type NailShape = (typeof SHAPES)[number]
export type NailLength = (typeof LENGTHS)[number]
export type NailTechnique = (typeof TECHNIQUES)[number]
export type NailSetTag = (typeof NAIL_SET_TAGS)[number]

export function isNailSetTag(value: string): value is NailSetTag {
  return (NAIL_SET_TAGS as readonly string[]).includes(value)
}

export function nailSetTagFromValue(value: string): NailSetTag | undefined {
  const key = value.trim().toLowerCase()
  return isNailSetTag(key) ? key : undefined
}

export function isNailShape(value: string): value is NailShape {
  return (SHAPES as readonly string[]).includes(value)
}

export function isNailLength(value: string): value is NailLength {
  return (LENGTHS as readonly string[]).includes(value)
}

export function isNailTechnique(value: string): value is NailTechnique {
  return (TECHNIQUES as readonly string[]).includes(value)
}

const TAG_PHRASE_LABELS: Record<string, string> = {
  valentines: "Valentine's",
  "valentine's": "Valentine's",
  'new years': "New Year's",
  "new year's": "New Year's",
  'cat-eye': 'Cat eye',
  'cat eye': 'Cat eye',
  '3d-art': '3D art',
  '3d art': '3D art',
  'gel-x': 'Gel-X',
}

const TAG_WORD_LABELS: Record<string, string> = {
  french: 'French',
  christmas: 'Christmas',
  halloween: 'Halloween',
  "valentine's": "Valentine's",
  valentines: "Valentine's",
  "new year's": "New Year's",
  '3d': '3D',
  y2k: 'Y2K',
  'gel-x': 'Gel-X',
}

function formatTagDisplayWord(word: string, isFirst: boolean): string {
  const special = TAG_WORD_LABELS[word.toLowerCase()]
  if (special) return special
  const lower = word.toLowerCase()
  if (!lower) return lower
  if (!isFirst) return lower
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

export function formatTagDisplayLabel(tag: string): string {
  const normalized = tag.replace(/[_/]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!normalized) return ''
  const phrase = TAG_PHRASE_LABELS[normalized.toLowerCase()]
  if (phrase) return phrase
  const spaced = normalized.replace(/gel-x/gi, 'Gel-X').replace(/-/g, ' ')
  return spaced
    .split(' ')
    .filter(Boolean)
    .map((word, index) => formatTagDisplayWord(word, index === 0))
    .join(' ')
}

export function nailSetTagLabel(tag: string): string {
  const studioTag = nailSetTagFromValue(tag)
  return studioTag ? NAIL_SET_TAG_LABELS[studioTag] : formatTagDisplayLabel(tag)
}

export const STAFF_ROLES = ['admin', 'co_admin'] as const

export const SMS_RATE_LIMIT_PER_CLIENT = 3
export const SMS_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
export const SMS_DAILY_STUDIO_LIMIT = 80

export const REFERRAL_NOTE_MAX_LENGTH = 240

export const OTP_TTL_MS = 10 * 60 * 1000
export const OTP_MAX_ATTEMPTS = 5
export const OTP_MAX_SENDS_PER_HOUR = 5
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000
export const SESSION_MAX_AGE_SECONDS = 90 * 24 * 60 * 60

const AFTERCARE_TIPS = [
  'Wear gloves for dishes and cleaning for the first 48 hours so the gloss stays glassy.',
  'Cuticle oil twice a day keeps the set flexible and the shine looking fresh.',
  'Skip picking or peeling. If a nail lifts, text the studio and Leisel will help.',
  'Give the set a full hour after your appointment before heavy hand-washing.',
] as const

export const DEFAULT_AFTERCARE = AFTERCARE_TIPS[0]

export const PII_KEYS = [
  'email',
  'phone',
  'toPhone',
  'displayName',
  'firstName',
  'lastName',
  'clientName',
  'fullName',
  'address',
  'street',
  'homeAddress',
  'inviteTokenHash',
  'password',
  'hash',
  'salt',
] as const
