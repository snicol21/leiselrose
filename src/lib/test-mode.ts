const PRODUCTION_NEON_HOST_MARKERS = [
  'ep-odd-glade-bldvgmsl',
  'br-shy-mud-bl2wyiuh',
] as const

export const INTEGRATION_TEST_DIR = '.integration-test'

function envFlag(name: string): boolean {
  return process.env[name]?.trim().toLowerCase() === 'true'
}

function isProductionRuntime(): boolean {
  return process.env.VERCEL_ENV === 'production'
}

function dryRunFlagsRequested(): boolean {
  return (
    envFlag('SMS_DRY_RUN') ||
    envFlag('EMAIL_DRY_RUN') ||
    envFlag('INTEGRATION_TEST_MODE') ||
    envFlag('ALLOW_TEST_SEED') ||
    envFlag('TEST_LOGIN')
  )
}

export function assertNoProductionTestMode(action = 'test or dry-run helpers'): void {
  if (!isProductionRuntime()) return
  if (!dryRunFlagsRequested()) return
  throw new Error(
    `Refusing ${action}: VERCEL_ENV is production. Dry-run, integration test mode, and test seed helpers never run in production.`,
  )
}

export function twilioEnvConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_FROM_NUMBER?.trim(),
  )
}

export function isSmsDryRun(): boolean {
  if (isProductionRuntime()) return false
  return envFlag('SMS_DRY_RUN') || envFlag('INTEGRATION_TEST_MODE') || !twilioEnvConfigured()
}

export function isEmailDryRun(): boolean {
  if (isProductionRuntime()) return false
  return envFlag('EMAIL_DRY_RUN') || envFlag('INTEGRATION_TEST_MODE')
}

export function canCaptureOutbound(): boolean {
  if (isProductionRuntime()) return false
  return isSmsDryRun() || isEmailDryRun() || envFlag('INTEGRATION_TEST_MODE')
}

export function canUseTestHelpers(): boolean {
  if (isProductionRuntime()) return false
  return envFlag('INTEGRATION_TEST_MODE')
}

export function canUseTestLogin(): boolean {
  if (isProductionRuntime()) return false
  if (!envFlag('TEST_LOGIN') || !envFlag('INTEGRATION_TEST_MODE')) return false
  if (looksLikeProductionDatabase()) return false
  return true
}

function databaseUrl(): string {
  return process.env.DATABASE_URL?.trim() || ''
}

export function looksLikeProductionDatabase(url = databaseUrl()): boolean {
  const value = url.trim()
  if (!value) return true

  const productionUrl = process.env.PRODUCTION_DATABASE_URL?.trim()
  if (productionUrl && value === productionUrl) return true

  const productionHost = process.env.PRODUCTION_DATABASE_HOST?.trim().toLowerCase()
  const lower = value.toLowerCase()
  if (productionHost && lower.includes(productionHost)) return true

  for (const marker of PRODUCTION_NEON_HOST_MARKERS) {
    if (lower.includes(marker)) return true
  }

  return false
}

function isLocalDatabaseUrl(url = databaseUrl()): boolean {
  try {
    const parsed = new URL(url)
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
  } catch {
    return /localhost|127\.0\.0\.1/.test(url)
  }
}

export function assertSafeTestDatabase(action = 'test seed'): void {
  assertNoProductionTestMode(action)
  if (isProductionRuntime()) {
    throw new Error(`Refusing ${action}: VERCEL_ENV is production.`)
  }
  if (process.env.ALLOW_TEST_SEED !== 'true') {
    throw new Error(`Refusing ${action}: set ALLOW_TEST_SEED=true.`)
  }

  const url = databaseUrl()
  if (!url) {
    throw new Error(`Refusing ${action}: DATABASE_URL is missing.`)
  }
  if (looksLikeProductionDatabase(url)) {
    throw new Error(
      `Refusing ${action}: DATABASE_URL looks like the production database. Use local Postgres or the Neon integration-test branch.`,
    )
  }
  if (!isLocalDatabaseUrl(url) && process.env.TEST_DATABASE !== 'true') {
    throw new Error(
      `Refusing ${action}: remote DATABASE_URL requires TEST_DATABASE=true and must not point at production.`,
    )
  }
}
