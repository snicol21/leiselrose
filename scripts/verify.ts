import 'dotenv/config'
import {
  applyVerifyEnv,
  appIsReady,
  fail,
  productionBuildExists,
  runOrExit,
  startProductionServer,
  stopProcess,
  waitForAppReady,
} from './verify-lib'

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  runOrExit('pnpm', ['verify:setup'], env)
  runOrExit('pnpm', ['check:hygiene'], env)
  runOrExit('pnpm', ['lint'], env)
  runOrExit('pnpm', ['typecheck'], env)

  if (!productionBuildExists()) {
    runOrExit('pnpm', ['build'], env)
  }

  let server = null as ReturnType<typeof startProductionServer> | null
  const alreadyReady = await appIsReady()
  if (!alreadyReady) {
    server = startProductionServer(env)
  } else {
    const probe = await fetch(`${env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/test/login`)
    if (probe.status !== 200) {
      fail('Port 3000 is serving the app without test login. Stop that process and re-run pnpm verify.')
    }
  }

  try {
    await waitForAppReady()
    runOrExit('pnpm', ['verify:login'], env)
    runOrExit('pnpm', ['test'], env)
    runOrExit('pnpm', ['verify:shots'], env)
    runOrExit('pnpm', ['verify:launch'], env)
    runOrExit('pnpm', ['verify:cls'], env)
    runOrExit('pnpm', ['verify:dividers'], env)
    runOrExit('pnpm', ['verify:chrome'], env)
    runOrExit('pnpm', ['verify:fab'], env)
    runOrExit('pnpm', ['verify:nav-scroll'], env)
    runOrExit('pnpm', ['verify:skeletons'], env)
    runOrExit('pnpm', ['verify:legal-routes'], env)
    runOrExit('pnpm', ['verify:nav-active'], env)
    runOrExit('pnpm', ['verify:activity-links'], env)
    runOrExit('pnpm', ['verify:set-card-actions'], env)
    runOrExit('pnpm', ['verify:name-rose-align'], env)
  } finally {
    stopProcess(server)
  }

  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  console.log(`pnpm verify finished in ${seconds}s`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
