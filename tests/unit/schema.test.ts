import { describe, expect, it } from 'vitest'
import { STARTUP_SCHEMA_STATEMENTS } from '../../src/lib/schema'

describe('startup schema compatibility', () => {
  it('leaves unused close-up strip columns in place on existing databases', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).not.toMatch(/DROP COLUMN[^;]*detail_strip/i)
    expect(joined).not.toMatch(/DROP TYPE[^;]*detail_strip/i)
    expect(joined).not.toMatch(/DROP INDEX[^;]*detail_strip/i)
  })

  it('adds nullable photo framing columns safely on existing databases', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).toContain('ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "focal_x" numeric')
    expect(joined).toContain('ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "focal_y" numeric')
    expect(joined).toContain('ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "focal_zoom" numeric')
  })

  it('creates the homepage settings global table safely on first boot', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).toContain('CREATE TABLE IF NOT EXISTS "public"."homepage_settings"')
    expect(joined).toContain('INSERT INTO "public"."homepage_settings"')
    expect(joined).toContain('homepage_settings_id')
  })
})
