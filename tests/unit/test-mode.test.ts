import { afterEach, describe, expect, it } from 'vitest'
import {
  assertNoProductionTestMode,
  assertSafeTestDatabase,
  isEmailDryRun,
  isSmsDryRun,
  looksLikeProductionDatabase,
  canUseTestLogin,
} from '../../src/lib/test-mode'

const ORIGINAL = {
  VERCEL_ENV: process.env.VERCEL_ENV,
  SMS_DRY_RUN: process.env.SMS_DRY_RUN,
  EMAIL_DRY_RUN: process.env.EMAIL_DRY_RUN,
  INTEGRATION_TEST_MODE: process.env.INTEGRATION_TEST_MODE,
  ALLOW_TEST_SEED: process.env.ALLOW_TEST_SEED,
  TEST_LOGIN: process.env.TEST_LOGIN,
  TEST_DATABASE: process.env.TEST_DATABASE,
  DATABASE_URL: process.env.DATABASE_URL,
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
  TWILIO_FROM_NUMBER: process.env.TWILIO_FROM_NUMBER,
}

function restore() {
  for (const [key, value] of Object.entries(ORIGINAL)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}

describe('test mode safety', () => {
  afterEach(() => {
    restore()
  })

  it('never dry-runs SMS or email in production', () => {
    process.env.VERCEL_ENV = 'production'
    process.env.SMS_DRY_RUN = 'true'
    process.env.EMAIL_DRY_RUN = 'true'
    process.env.INTEGRATION_TEST_MODE = 'true'
    delete process.env.TWILIO_ACCOUNT_SID
    delete process.env.TWILIO_AUTH_TOKEN
    delete process.env.TWILIO_FROM_NUMBER
    expect(isSmsDryRun()).toBe(false)
    expect(isEmailDryRun()).toBe(false)
    expect(() => assertNoProductionTestMode()).toThrow(/production/)
  })

  it('honors explicit dry-run flags outside production', () => {
    delete process.env.VERCEL_ENV
    process.env.SMS_DRY_RUN = 'true'
    process.env.EMAIL_DRY_RUN = 'true'
    process.env.TWILIO_ACCOUNT_SID = 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
    process.env.TWILIO_AUTH_TOKEN = 'token'
    process.env.TWILIO_FROM_NUMBER = '+15551234567'
    expect(isSmsDryRun()).toBe(true)
    expect(isEmailDryRun()).toBe(true)
  })

  it('refuses production-looking database URLs and missing seed flags', () => {
    delete process.env.VERCEL_ENV
    process.env.ALLOW_TEST_SEED = 'true'
    process.env.DATABASE_URL =
      'postgresql://user:pass@ep-odd-glade-bldvgmsl.c-17.us-east-1.aws.neon.tech/neondb'
    expect(looksLikeProductionDatabase()).toBe(true)
    expect(() => assertSafeTestDatabase()).toThrow(/production/)

    process.env.ALLOW_TEST_SEED = 'false'
    process.env.DATABASE_URL = 'postgresql://leiselrose:leiselrose_test@127.0.0.1:5432/leiselrose_integration'
    expect(() => assertSafeTestDatabase()).toThrow(/ALLOW_TEST_SEED/)
  })

  it('allows local Postgres when ALLOW_TEST_SEED is true', () => {
    delete process.env.VERCEL_ENV
    process.env.ALLOW_TEST_SEED = 'true'
    process.env.DATABASE_URL = 'postgresql://leiselrose:leiselrose_test@127.0.0.1:5432/leiselrose_integration'
    expect(() => assertSafeTestDatabase()).not.toThrow()
  })

  it('never opens test login in production even when flags are set', () => {
    process.env.VERCEL_ENV = 'production'
    process.env.TEST_LOGIN = 'true'
    process.env.INTEGRATION_TEST_MODE = 'true'
    process.env.DATABASE_URL = 'postgresql://leiselrose:leiselrose_test@127.0.0.1:5432/leiselrose_integration'
    expect(canUseTestLogin()).toBe(false)
    expect(() => assertNoProductionTestMode()).toThrow(/production/)
  })

  it('opens test login only with both flags on a non-production database', () => {
    delete process.env.VERCEL_ENV
    process.env.TEST_LOGIN = 'true'
    process.env.INTEGRATION_TEST_MODE = 'true'
    process.env.DATABASE_URL = 'postgresql://leiselrose:leiselrose_test@127.0.0.1:5432/leiselrose_integration'
    expect(canUseTestLogin()).toBe(true)

    process.env.TEST_LOGIN = 'false'
    expect(canUseTestLogin()).toBe(false)

    process.env.TEST_LOGIN = 'true'
    process.env.DATABASE_URL =
      'postgresql://user:pass@ep-odd-glade-bldvgmsl.c-17.us-east-1.aws.neon.tech/neondb'
    expect(canUseTestLogin()).toBe(false)
  })
})
