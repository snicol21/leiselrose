import 'dotenv/config'
import { playwrightStorageState } from '../src/lib/playwright-storage'
import { applyVerifyEnv, clientStoragePath, fail, staffStoragePath, VERIFY_BASE_URL, waitForAppReady, writeJson } from './verify-lib'

async function loginAs(as: 'staff' | 'client') {
  const response = await fetch(`${VERIFY_BASE_URL}/api/test/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ as }),
  })
  if (!response.ok) {
    fail(`Test login as ${as} failed with HTTP ${response.status}.`)
  }
  const cookie = response.headers.getSetCookie?.().find((value) => value.startsWith('payload-token='))
    || response.headers.get('set-cookie')
  const token = cookie?.match(/payload-token=([^;]+)/)?.[1]
  if (!token) fail(`Test login as ${as} did not set payload-token.`)
  writeJson(as === 'staff' ? staffStoragePath() : clientStoragePath(), playwrightStorageState(token, VERIFY_BASE_URL))
  return token
}

async function main() {
  Object.assign(process.env, applyVerifyEnv())
  await waitForAppReady()
  const probe = await fetch(`${VERIFY_BASE_URL}/api/test/login`)
  if (probe.status !== 200) {
    fail('Test login is closed. Start the app with TEST_LOGIN=true and INTEGRATION_TEST_MODE=true outside production.')
  }
  await loginAs('staff')
  await loginAs('client')
  console.log('Wrote staff and client storage state from test login.')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
