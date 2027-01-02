import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  APP_BUILD_ENDPOINT,
  APP_BUILD_META_NAME,
  APP_BUILD_TEST_COOKIE,
  APP_BUILD_TEST_HEADER,
  canOverrideAppBuildId,
  sanitizeAppBuildId,
} from '../../src/lib/app-build'
import { resolveAppBuildId } from '../../src/lib/app-build-id'
import { shouldReloadForBuildSkew } from '../../src/lib/build-skew-recovery'

const ROOT = path.resolve(__dirname, '../..')

describe('app build id', () => {
  it('accepts a compact build id and rejects empty or unsafe values', () => {
    expect(sanitizeAppBuildId(' abc123 ')).toBe('abc123')
    expect(sanitizeAppBuildId('build-old')).toBe('build-old')
    expect(sanitizeAppBuildId('')).toBe('')
    expect(sanitizeAppBuildId('bad id')).toBe('')
    expect(sanitizeAppBuildId('<script>')).toBe('')
  })

  it('honors the test seam outside Vercel production', () => {
    expect(canOverrideAppBuildId(undefined)).toBe(true)
    expect(canOverrideAppBuildId('preview')).toBe(true)
    expect(canOverrideAppBuildId('production')).toBe(false)
    const previous = process.env.VERCEL_ENV
    delete process.env.VERCEL_ENV
    expect(resolveAppBuildId('seam-build')).toBe('seam-build')
    process.env.VERCEL_ENV = 'production'
    expect(resolveAppBuildId('seam-build')).not.toBe('seam-build')
    if (previous === undefined) delete process.env.VERCEL_ENV
    else process.env.VERCEL_ENV = previous
  })
})

describe('build skew recovery', () => {
  it('reloads once when the running build differs from the server', () => {
    expect(shouldReloadForBuildSkew('old', 'new', null)).toBe(true)
    expect(shouldReloadForBuildSkew('old', 'new', 'new')).toBe(false)
    expect(shouldReloadForBuildSkew('same', 'same', null)).toBe(false)
    expect(shouldReloadForBuildSkew('', 'new', null)).toBe(false)
  })

  it('exposes a no-store build endpoint and skips reload during form entry or upload', () => {
    const route = readFileSync(path.join(ROOT, 'src/app/(frontend)/api/public/build/route.ts'), 'utf8')
    const recovery = readFileSync(path.join(ROOT, 'src/lib/build-skew-recovery.ts'), 'utf8')
    const sw = readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8')
    expect(route).toContain('PWA_PRIVATE_CACHE_CONTROL')
    expect(route).toContain('APP_BUILD_TEST_HEADER')
    expect(route).toContain('APP_BUILD_TEST_COOKIE')
    expect(recovery).toContain('APP_BUILD_ENDPOINT')
    expect(recovery).toContain('APP_BUILD_META_NAME')
    expect(APP_BUILD_TEST_HEADER).toBe('x-leiselrose-test-build-id')
    expect(APP_BUILD_TEST_COOKIE).toBe('lr-test-build-id')
    expect(APP_BUILD_ENDPOINT).toBe('/api/public/build')
    expect(APP_BUILD_META_NAME).toBe('lr-build-id')
    expect(recovery).toContain('visibilitychange')
    expect(recovery).toContain('shouldDeferBuildReload')
    expect(recovery).toContain('upload-progress-meter')
    expect(recovery).toContain('data-app-launch')
    expect(recovery).toContain('INPUT')
    expect(sw).toContain("PRIVATE_PATH_PREFIXES = ['/studio', '/my-nails', '/login', '/admin', '/api/']")
    expect(sw).toContain("pathname.indexOf('/api/media/') === 0")
    expect(sw).toContain('if (isRangeRequest(request)) return')
  })
})
