#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const target = process.argv[2] || 'scripts/verify.ts'

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    stdio: 'inherit',
    env: process.env,
    shell: false,
  })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

if (!existsSync(path.join(ROOT, 'node_modules', 'tsx'))) {
  run('pnpm', ['install', '--frozen-lockfile'])
}

run('pnpm', ['exec', 'tsx', target])
