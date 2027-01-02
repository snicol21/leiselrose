export const APP_BUILD_META_NAME = 'lr-build-id'
export const APP_BUILD_ENDPOINT = '/api/public/build'
export const APP_BUILD_TEST_HEADER = 'x-leiselrose-test-build-id'
export const APP_BUILD_TEST_COOKIE = 'lr-test-build-id'
export const BUILD_SKEW_RELOAD_KEY = 'leiselrose:build-skew-reload'

const BUILD_ID_PATTERN = /^[A-Za-z0-9._:-]+$/

export function sanitizeAppBuildId(value: string | null | undefined): string {
  const trimmed = (value || '').trim()
  if (!trimmed || trimmed.length > 128) return ''
  if (!BUILD_ID_PATTERN.test(trimmed)) return ''
  return trimmed
}

export function canOverrideAppBuildId(vercelEnv: string | undefined): boolean {
  return vercelEnv !== 'production'
}
