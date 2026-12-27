import 'dotenv/config'
import { spawnSync } from 'node:child_process'
import { assertSafeTestDatabase } from '../src/lib/test-mode'

function run(command: string, args: string[], env: NodeJS.ProcessEnv) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    env,
    shell: false,
  })
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

async function main() {
  process.env.ALLOW_TEST_SEED = process.env.ALLOW_TEST_SEED || 'true'
  process.env.INTEGRATION_TEST_MODE = 'true'
  process.env.SMS_DRY_RUN = 'true'
  process.env.EMAIL_DRY_RUN = 'true'
  if (!process.env.TEST_DATABASE && /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || '')) {
    process.env.TEST_DATABASE = 'true'
  }

  assertSafeTestDatabase('verify:integration')

  const env = {
    ...process.env,
    ALLOW_TEST_SEED: 'true',
    INTEGRATION_TEST_MODE: 'true',
    SMS_DRY_RUN: 'true',
    EMAIL_DRY_RUN: 'true',
  }

  run('pnpm', ['seed:integration'], env)
  run(
    'pnpm',
    ['exec', 'playwright', 'test', '--config=playwright.integration.config.ts'],
    {
      ...env,
      NODE_OPTIONS: '--no-deprecation --import=tsx/esm',
    },
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
