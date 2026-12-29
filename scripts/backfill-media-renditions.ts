import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { backfillMediaRenditions } from '../src/lib/media-rendition-backfill'

async function main() {
  const payload = await getPayload({ config })
  const limitArg = process.argv.find((arg) => arg.startsWith('--limit='))
  const limit = limitArg ? Number(limitArg.slice('--limit='.length)) : 1000
  const counts = await backfillMediaRenditions(payload, {
    limit: Number.isFinite(limit) ? limit : 1000,
  })
  payload.logger.info(
    `Media rendition backfill scanned ${counts.scanned}, generated ${counts.generated} renditions, kept ${counts.keptOriginal} originals, skipped ${counts.skipped}, failed ${counts.failed}, remaining ${counts.remaining}`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
