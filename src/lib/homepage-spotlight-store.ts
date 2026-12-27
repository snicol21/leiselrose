import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import {
  DEFAULT_HOMEPAGE_SPOTLIGHT,
  homepageSpotlightFromUnknown,
  normalizeHomepageSpotlight,
  type HomepageSpotlightSettings,
} from './homepage-spotlight'
import { HOMEPAGE_SETTINGS_SCHEMA_STATEMENTS } from './schema'

export async function ensureHomepageSettingsSchema(payload: Payload): Promise<void> {
  for (const statement of HOMEPAGE_SETTINGS_SCHEMA_STATEMENTS) {
    try {
      await payload.db.drizzle.execute(sql.raw(statement))
    } catch (error) {
      payload.logger.warn({
        err: error,
        msg: `Homepage settings schema statement skipped: ${statement}`,
      })
    }
  }
}

export async function readHomepageSpotlight(payload: Payload): Promise<HomepageSpotlightSettings> {
  try {
    const doc = await payload.findGlobal({
      slug: 'homepage-settings',
      overrideAccess: true,
      depth: 0,
    })
    return homepageSpotlightFromUnknown(doc)
  } catch (error) {
    payload.logger.warn({
      err: error,
      msg: 'Homepage settings global unavailable, using spotlight defaults.',
    })
    try {
      await ensureHomepageSettingsSchema(payload)
      const doc = await payload.findGlobal({
        slug: 'homepage-settings',
        overrideAccess: true,
        depth: 0,
      })
      return homepageSpotlightFromUnknown(doc)
    } catch {
      return { ...DEFAULT_HOMEPAGE_SPOTLIGHT }
    }
  }
}

export async function writeHomepageSpotlight(
  payload: Payload,
  patch: Partial<HomepageSpotlightSettings>,
): Promise<HomepageSpotlightSettings> {
  const current = await readHomepageSpotlight(payload)
  const next = normalizeHomepageSpotlight({ ...current, ...patch })
  try {
    const saved = await payload.updateGlobal({
      slug: 'homepage-settings',
      overrideAccess: true,
      data: {
        spotlightEnabled: next.spotlightEnabled,
        spotlightTitle: next.spotlightTitle,
        spotlightTag: next.spotlightTag,
      },
    })
    return homepageSpotlightFromUnknown(saved)
  } catch (error) {
    payload.logger.warn({
      err: error,
      msg: 'Homepage settings update failed, ensuring schema and retrying.',
    })
    await ensureHomepageSettingsSchema(payload)
    const saved = await payload.updateGlobal({
      slug: 'homepage-settings',
      overrideAccess: true,
      data: {
        spotlightEnabled: next.spotlightEnabled,
        spotlightTitle: next.spotlightTitle,
        spotlightTag: next.spotlightTag,
      },
    })
    return homepageSpotlightFromUnknown(saved)
  }
}
