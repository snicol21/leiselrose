import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { backfillMediaPlaceholders } from '../src/lib/media-placeholder-backfill'

async function main() {
  const payload = await getPayload({ config })
  const limitArg = process.argv.find((arg) => arg.startsWith('--limit='))
  const limit = limitArg ? Number(limitArg.slice('--limit='.length)) : 1000
  const counts = await backfillMediaPlaceholders(payload, {
    limit: Number.isFinite(limit) ? limit : 1000,
  })
  payload.logger.info(
    `Media placeholder backfill scanned ${counts.scanned}, generated ${counts.placeholdersGenerated} placeholders, generated ${counts.postersGenerated} posters, skipped ${counts.skipped}, failed ${counts.failed}, remaining ${counts.remaining}`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
