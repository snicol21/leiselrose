import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { composeFullName, splitDisplayName } from '../src/lib/names'

async function main() {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1000,
    pagination: false,
  })

  let updated = 0
  let skipped = 0

  for (const user of result.docs) {
    const existingFirst = String(user.firstName || '').trim()
    if (existingFirst) {
      skipped += 1
      continue
    }

    const split = splitDisplayName(user.displayName)
    if (!split.firstName) {
      skipped += 1
      continue
    }

    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      context: { seed: true },
      data: {
        firstName: split.firstName,
        lastName: split.lastName,
        displayName: composeFullName(split.firstName, split.lastName) || user.displayName,
      },
    })
    updated += 1
  }

  console.log(`Backfilled names for ${updated} users. Skipped ${skipped} already migrated rows.`)
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
