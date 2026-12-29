import { readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const STATIC_DIR = path.join(ROOT, '.next/static')
const TOTAL_JS_BUDGET_BYTES = 4_200_000
const MAX_CHUNK_BUDGET_BYTES = 950_000

function walkJs(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkJs(full, files)
      continue
    }
    if (entry.isFile() && entry.name.endsWith('.js')) files.push(full)
  }
  return files
}

if (!statSync(STATIC_DIR, { throwIfNoEntry: false })) {
  console.error('check-bundle-budget: .next/static is missing. Run pnpm build first.')
  process.exit(1)
}

const files = walkJs(STATIC_DIR)
let total = 0
let failed = false
for (const file of files) {
  const size = statSync(file).size
  total += size
  if (size > MAX_CHUNK_BUDGET_BYTES) {
    failed = true
    console.error(
      `check-bundle-budget: ${path.relative(ROOT, file)} is ${size} bytes, over the ${MAX_CHUNK_BUDGET_BYTES} byte chunk budget.`,
    )
  }
}

console.log(
  `check-bundle-budget: ${files.length} JS files, ${total} bytes total, budget ${TOTAL_JS_BUDGET_BYTES} bytes.`,
)

if (total > TOTAL_JS_BUDGET_BYTES) {
  failed = true
  console.error(
    `check-bundle-budget: total JS ${total} bytes exceeds the ${TOTAL_JS_BUDGET_BYTES} byte budget.`,
  )
}

process.exit(failed ? 1 : 0)
