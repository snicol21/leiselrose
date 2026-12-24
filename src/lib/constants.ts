export const STUDIO_NAME = 'Leisel Rose'
export const STUDIO_DOMAIN = 'leiselrose.com'

export const SHAPES = ['Almond', 'Coffin', 'Square', 'Stiletto', 'Round', 'Oval'] as const
export const LENGTHS = ['Short', 'Medium', 'Long'] as const
export const TECHNIQUES = ['Gel-X', 'Builder Gel', 'Gel Polish', 'Acrylic', 'Nail Art'] as const

export type NailShape = (typeof SHAPES)[number]
export type NailLength = (typeof LENGTHS)[number]
export type NailTechnique = (typeof TECHNIQUES)[number]

export const STAFF_ROLES = ['admin', 'co_admin'] as const
export type StaffRole = (typeof STAFF_ROLES)[number]
export type UserRole = StaffRole | 'client'

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const SMS_RATE_LIMIT_PER_CLIENT = 3
export const SMS_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
export const SMS_DAILY_STUDIO_LIMIT = 80

export const OTP_TTL_MS = 10 * 60 * 1000
export const OTP_MAX_ATTEMPTS = 5
export const OTP_MAX_SENDS_PER_HOUR = 5
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000
export const SESSION_MAX_AGE_SECONDS = 90 * 24 * 60 * 60

export const AFTERCARE_TIPS = [
  'Wear gloves for dishes and cleaning for the first 48 hours so the gloss stays glassy.',
  'Cuticle oil twice a day keeps the set flexible and the shine looking fresh.',
  'Skip picking or peeling — if a nail lifts, text the studio and Leisel will help.',
  'Give the set a full hour after your appointment before heavy hand-washing.',
] as const

export const DEFAULT_AFTERCARE = AFTERCARE_TIPS[0]

export const PII_KEYS = [
  'email',
  'phone',
  'toPhone',
  'displayName',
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
