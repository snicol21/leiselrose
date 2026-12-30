import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { backfillClientSmsOptIn } from '../src/lib/sms-opt-in'

async function main() {
  const payload = await getPayload({ config })
  const counts = await backfillClientSmsOptIn(payload)
  console.log(
    `SMS opt-in backfill scanned ${counts.scanned} users, updated ${counts.updated} client rows, skipped ${counts.skipped}.`,
  )
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
