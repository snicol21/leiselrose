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

  it('adds nullable media placeholder columns safely on existing databases', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).toContain('ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "blur_data_u_r_l" varchar')
    expect(joined).toContain('ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "dominant_color" varchar')
  })

  it('adds nullable media rendition columns safely on existing databases', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).toContain('ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "rendition_url" varchar')
    expect(joined).toContain('ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "rendition_filename" varchar')
    expect(joined).toContain('ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "rendition_filesize" numeric')
    expect(joined).toContain('ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "rendition_width" numeric')
    expect(joined).toContain('ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "rendition_height" numeric')
    expect(joined).toContain('ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "rendition_skipped" boolean DEFAULT false')
  })

  it('creates the homepage settings global table safely on first boot', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).toContain('CREATE TABLE IF NOT EXISTS "public"."homepage_settings"')
    expect(joined).toContain('INSERT INTO "public"."homepage_settings"')
    expect(joined).toContain('homepage_settings_id')
  })

  it('creates nail set reactions with per-user and per-visitor uniqueness', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).toContain('CREATE TABLE IF NOT EXISTS "public"."nail_set_reactions"')
    expect(joined).toContain('nail_set_reactions_set_user_uidx')
    expect(joined).toContain('nail_set_reactions_set_visitor_uidx')
    expect(joined).toContain('("set_id", "user_id") WHERE "user_id" IS NOT NULL')
    expect(joined).toContain('("set_id", "visitor_id") WHERE "visitor_id" IS NOT NULL')
  })

  it('adds referral columns, the referrals table, and the referral SMS kind safely', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).toContain('ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "referral_code" varchar')
    expect(joined).toContain('ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "referred_by_id" integer')
    expect(joined).toContain('ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "seen_activity_ids" jsonb')
    expect(joined).toContain('ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "home_screen_tip_dismissed_at" timestamp(3) with time zone')
    expect(joined).toContain('CREATE TABLE IF NOT EXISTS "public"."referrals"')
    expect(joined).toContain(`ADD VALUE 'referral'`)
  })

  it('backfills account_enabled only when the column is first added', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).toContain('ADD COLUMN "account_enabled" boolean DEFAULT false')
    expect(joined).toContain('IF NOT EXISTS (SELECT 1 FROM information_schema.columns')
    expect(joined).not.toContain(
      'UPDATE "users" SET "account_enabled" = true WHERE COALESCE("account_enabled", false) = false',
    )
  })

  it('adds lookbook, client history, and SMS sort indexes for larger catalogs', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).toContain(
      'CREATE INDEX IF NOT EXISTS "nail_sets_featured_completed_idx" ON "nail_sets" USING btree ("featured_in_lookbook", "completed_at" DESC)',
    )
    expect(joined).toContain(
      'CREATE INDEX IF NOT EXISTS "nail_sets_client_completed_idx" ON "nail_sets" USING btree ("client_id", "completed_at" DESC)',
    )
    expect(joined).toContain(
      'CREATE INDEX IF NOT EXISTS "sms_messages_sent_at_idx" ON "sms_messages" USING btree ("sent_at" DESC)',
    )
    expect(joined).toContain('ALTER TABLE "sms_messages" ADD COLUMN IF NOT EXISTS "automatic" boolean DEFAULT false')
  })

  it('opts invited clients into SMS without touching STOP rows or admins', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).toContain(
      `UPDATE "users" SET "sms_opt_in" = true WHERE "role" = 'client' AND COALESCE(TRIM("phone"), '') <> '' AND (COALESCE("account_enabled", false) = true OR "welcome_sent_at" IS NOT NULL) AND "sms_opted_out_at" IS NULL AND COALESCE("sms_opt_in", false) = false`,
    )
  })

  it('clears leftover Acrylic techniques without dropping the production enum', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).toContain(`UPDATE "nail_sets" SET "technique" = NULL WHERE "technique"::text = 'Acrylic'`)
    expect(joined).not.toMatch(/DROP TYPE[^;]*enum_nail_sets_technique/i)
    expect(joined).not.toMatch(/ALTER TYPE[^;]*enum_nail_sets_technique/i)
  })
})
