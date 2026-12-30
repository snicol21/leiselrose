import 'dotenv/config'
import { spawnSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { applyVerifyEnv, fail, runOrExit } from './verify-lib'
import { looksLikeProductionDatabase } from '../src/lib/test-mode'

const LOCAL_URL = 'postgresql://leiselrose:leiselrose_test@127.0.0.1:5432/leiselrose'

function commandExists(name: string) {
  const result = spawnSync('bash', ['-lc', `command -v ${name}`], { encoding: 'utf8' })
  return result.status === 0
}

function runQuiet(command: string, args: string[]) {
  return spawnSync(command, args, { encoding: 'utf8' })
}

function canConnect(url: string) {
  const result = spawnSync('psql', [url, '-c', 'select 1'], { encoding: 'utf8' })
  return result.status === 0
}

function ensureEnvFile() {
  const envPath = path.resolve(process.cwd(), '.env')
  if (existsSync(envPath)) return
  const secret = process.env.PAYLOAD_SECRET || 'local-verify-payload-secret-not-for-production'
  const databaseUrl = process.env.DATABASE_URL || LOCAL_URL
  writeFileSync(
    envPath,
    [
      `NEXT_PUBLIC_APP_URL="http://localhost:3000"`,
      `PAYLOAD_SECRET="${secret}"`,
      `DATABASE_URL="${databaseUrl}"`,
      `SEED_DEMO="true"`,
      `SEED_ADMIN_EMAIL="leisel@example.com"`,
      `SEED_ADMIN_PASSWORD="ci-admin-password-not-for-production"`,
      `SEED_ADMIN_NAME="Leisel"`,
      `SEED_ADMIN_PHONE="+15555550100"`,
      `SEED_COADMIN_EMAIL="spencer@example.com"`,
      `SEED_COADMIN_PASSWORD="ci-coadmin-password-not-for-production"`,
      `SEED_COADMIN_NAME="Spencer"`,
      `SEED_COADMIN_PHONE="+15555550199"`,
      `ALLOW_TEST_SEED="true"`,
      `INTEGRATION_TEST_MODE="true"`,
      `SMS_DRY_RUN="true"`,
      `EMAIL_DRY_RUN="true"`,
      `TEST_LOGIN="true"`,
      '',
    ].join('\n'),
  )
  process.env.PAYLOAD_SECRET = secret
  process.env.DATABASE_URL = databaseUrl
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
  process.env.SEED_DEMO = 'true'
  process.env.SEED_ADMIN_EMAIL = 'leisel@example.com'
  process.env.SEED_ADMIN_PASSWORD = 'ci-admin-password-not-for-production'
  process.env.SEED_ADMIN_NAME = 'Leisel'
  process.env.SEED_ADMIN_PHONE = '+15555550100'
  process.env.SEED_COADMIN_EMAIL = 'spencer@example.com'
  process.env.SEED_COADMIN_PASSWORD = 'ci-coadmin-password-not-for-production'
  process.env.SEED_COADMIN_NAME = 'Spencer'
  process.env.SEED_COADMIN_PHONE = '+15555550199'
}

async function ensureLocalPostgres() {
  if (canConnect(process.env.DATABASE_URL || LOCAL_URL)) return
  if (!commandExists('psql')) {
    if (runQuiet('sudo', ['-n', 'true']).status === 0) {
      runOrExit('sudo', ['apt-get', 'update', '-qq'])
      runOrExit('sudo', ['apt-get', 'install', '-y', '-qq', 'postgresql', 'postgresql-contrib'])
    } else {
      fail('Postgres is not reachable and psql is missing. Set DATABASE_URL to local Postgres or the Neon integration-test branch.')
    }
  }
  runQuiet('sudo', ['pg_ctlcluster', '16', 'main', 'start'])
  runQuiet('sudo', ['-u', 'postgres', 'psql', '-c', "CREATE USER leiselrose WITH PASSWORD 'leiselrose_test' SUPERUSER;"])
  runQuiet('sudo', ['-u', 'postgres', 'psql', '-c', 'CREATE DATABASE leiselrose OWNER leiselrose;'])
  if (!canConnect(LOCAL_URL)) {
    fail('Local Postgres did not accept the verification DATABASE_URL.')
  }
  if (!process.env.DATABASE_URL) process.env.DATABASE_URL = LOCAL_URL
}

async function main() {
  ensureEnvFile()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  if (!process.env.DATABASE_URL) process.env.DATABASE_URL = LOCAL_URL
  if (looksLikeProductionDatabase(process.env.DATABASE_URL)) {
    fail('DATABASE_URL looks like production. Use local Postgres or the Neon integration-test branch.')
  }
  if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) && process.env.TEST_DATABASE !== 'true') {
    fail('Remote DATABASE_URL requires TEST_DATABASE=true.')
  }
  if (/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)) {
    await ensureLocalPostgres()
  } else if (!canConnect(process.env.DATABASE_URL)) {
    fail('DATABASE_URL is set but not reachable.')
  }

  if (!existsSync(path.resolve(process.cwd(), 'node_modules'))) {
    runOrExit('pnpm', ['install', '--frozen-lockfile'], env)
  }
  runOrExit('pnpm', ['seed:admins'], env)
  runOrExit('pnpm', ['seed:demo'], { ...env, SEED_DEMO: 'true' })
  runOrExit('pnpm', ['seed:integration'], env)
  if (runQuiet('sudo', ['-n', 'true']).status === 0) {
    runOrExit('pnpm', ['exec', 'playwright', 'install', '--with-deps', 'chromium', 'webkit'], env)
  } else {
    runOrExit('pnpm', ['exec', 'playwright', 'install', 'chromium', 'webkit'], env)
  }
  console.log('Verification environment is seeded and ready.')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
