import { NAIL_SET_TAGS } from './constants'

const TAG_ENUM_VALUES = NAIL_SET_TAGS.map((tag) => `'${tag}'`).join(', ')

export const STARTUP_SCHEMA_STATEMENTS = [
  `ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "_objectkey" varchar`,
  `ALTER TABLE "nail_sets" ALTER COLUMN "client_id" DROP NOT NULL`,
  `ALTER TABLE "nail_sets" ALTER COLUMN "price_cents" DROP NOT NULL`,
  `ALTER TABLE "nail_sets" ALTER COLUMN "price_cents" SET DEFAULT 0`,
  `ALTER TABLE "nail_sets" ALTER COLUMN "duration_minutes" DROP NOT NULL`,
  `ALTER TABLE "nail_sets" ALTER COLUMN "shape" DROP NOT NULL`,
  `ALTER TABLE "nail_sets" ALTER COLUMN "length" DROP NOT NULL`,
  `ALTER TABLE "nail_sets" ALTER COLUMN "technique" DROP NOT NULL`,
  `ALTER TABLE "nail_sets" ADD COLUMN IF NOT EXISTS "payment_notes" varchar`,
  `ALTER TABLE "login_codes" ADD COLUMN IF NOT EXISTS "email" character varying`,
  `ALTER TABLE "login_codes" ALTER COLUMN "phone" DROP NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "account_enabled" boolean DEFAULT false`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "welcome_sent_at" timestamp(3) with time zone`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "first_signed_in_at" timestamp(3) with time zone`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_login_at" timestamp(3) with time zone`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_activity_seen_at" timestamp(3) with time zone`,
  `UPDATE "users" SET "account_enabled" = true WHERE COALESCE("account_enabled", false) = false AND ("role" IN ('admin', 'co_admin') OR "invite_accepted_at" IS NOT NULL)`,
  `UPDATE "users" SET "first_signed_in_at" = "invite_accepted_at" WHERE "first_signed_in_at" IS NULL AND "invite_accepted_at" IS NOT NULL`,
  `UPDATE "users" SET "last_login_at" = COALESCE("last_login_at", "first_signed_in_at", "invite_accepted_at") WHERE "last_login_at" IS NULL AND ("first_signed_in_at" IS NOT NULL OR "invite_accepted_at" IS NOT NULL)`,
  `DO $$ BEGIN CREATE TYPE "public"."enum_nail_sets_tags" AS ENUM (${TAG_ENUM_VALUES}); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  `CREATE SEQUENCE IF NOT EXISTS "public"."nail_sets_tags_id_seq" AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1`,
  `CREATE TABLE IF NOT EXISTS "public"."nail_sets_tags" ("order" integer NOT NULL, "parent_id" integer NOT NULL, "value" "public"."enum_nail_sets_tags", "id" integer NOT NULL DEFAULT nextval('"public"."nail_sets_tags_id_seq"'::regclass))`,
  `ALTER SEQUENCE "public"."nail_sets_tags_id_seq" OWNED BY "public"."nail_sets_tags"."id"`,
  `DO $$ BEGIN ALTER TABLE ONLY "public"."nail_sets_tags" ADD CONSTRAINT "nail_sets_tags_pkey" PRIMARY KEY ("id"); EXCEPTION WHEN duplicate_object OR invalid_table_definition THEN NULL; END $$;`,
  `CREATE INDEX IF NOT EXISTS "nail_sets_tags_order_idx" ON "public"."nail_sets_tags" USING btree ("order")`,
  `CREATE INDEX IF NOT EXISTS "nail_sets_tags_parent_idx" ON "public"."nail_sets_tags" USING btree ("parent_id")`,
  `DO $$ BEGIN ALTER TABLE ONLY "public"."nail_sets_tags" ADD CONSTRAINT "nail_sets_tags_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."nail_sets"("id") ON DELETE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
] as const
