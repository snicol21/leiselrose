import { execFileSync } from 'node:child_process'

const LAYOUT = /(^|\/)(layout|template)\.(t|j)sx?$/
const CSS = /^src\/.+\.css$/
const COMPONENT = /^src\/components\/[^/]*(Nav|Fab|Shell|Layout)[^/]*\.(t|j)sx?$/
const MOTION = /^src\/.*(?:motion|animation|transitions).*\.(?:css|ts|tsx|js|mjs)$/
const PACKAGE = /^package\.json$/
const SELF = /^(?:\.github\/workflows\/ios-scroll-pin\.yml|scripts\/(?:verify-scroll-pin\.ts|verify-ios-scroll-pin\.ts|scroll-pin-measure\.ts|ios-scroll-pin-paths\.mjs))$/

export function iosScrollPinPathMatches(file) {
  if (PACKAGE.test(file)) return true
  if (CSS.test(file)) return true
  if (LAYOUT.test(file)) return true
  if (COMPONENT.test(file)) return true
  if (MOTION.test(file)) return true
  if (SELF.test(file)) return true
  return false
}

function changedFiles() {
  const base = process.env.IOS_SCROLL_PIN_BASE || process.env.GITHUB_BASE_REF || 'main'
  const range =
    process.env.GITHUB_EVENT_NAME === 'pull_request' ? `origin/${base}...HEAD` : 'HEAD~1...HEAD'
  try {
    execFileSync('git', ['fetch', 'origin', base, '--depth=1'], { stdio: 'ignore' })
  } catch {
    void 0
  }
  const output = execFileSync('git', ['diff', '--name-only', range], { encoding: 'utf8' })
  return output
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function main() {
  if (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch') {
    process.stdout.write('run=true\n')
    return
  }
  const files = changedFiles()
  const matched = files.filter(iosScrollPinPathMatches)
  const run = matched.length > 0
  process.stdout.write(`run=${run ? 'true' : 'false'}\n`)
  process.stdout.write(`matched=${matched.join(',')}\n`)
}

if (process.argv[1]?.endsWith('ios-scroll-pin-paths.mjs')) {
  main()
}
