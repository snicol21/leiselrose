import 'dotenv/config'

// Integration tests share the Neon database, which already has production columns
// that Payload's local schema push would try to drop. Skip that interactive push.
process.env.PAYLOAD_MIGRATING = 'true'
