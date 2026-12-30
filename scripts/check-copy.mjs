#!/usr/bin/env node
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { walkRepo } from './walk-repo.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const EM_DASH = '\u2014'
const SKIP_FILES = new Set([
  'pnpm-lock.yaml',
  'payload-types.ts',
  'payload-generated-schema.ts',
  'importMap.js',
])
const TEXT_EXT = new Set([
  '.css',
  '.html',
  '.js',
  '.json',
  '.md',
  '.mjs',
  '.cjs',
  '.svg',
  '.ts',
  '.tsx',
  '.txt',
  '.yml',
  '.yaml',
])

function textFiles() {
  return walkRepo(ROOT).filter((file) => {
    const name = path.basename(file)
    if (SKIP_FILES.has(name)) return false
    const ext = path.extname(name)
    return TEXT_EXT.has(ext) || name === 'AGENTS.md' || name === 'README.md'
  })
}

const hits = []
for (const file of textFiles()) {
  let text
  try {
    if (statSync(file).size > 2_000_000) continue
    text = readFileSync(file, 'utf8')
  } catch {
    continue
  }
  if (!text.includes(EM_DASH)) continue
  const lines = text.split(/\n/)
  lines.forEach((line, index) => {
    if (line.includes(EM_DASH)) {
      hits.push(`${path.relative(ROOT, file)}:${index + 1}`)
    }
  })
}

if (hits.length) {
  console.error('Em dash (U+2014) is forbidden in copy, source, tests, comments, and docs.')
  for (const hit of hits) console.error(`  ${hit}`)
  process.exit(1)
}

console.log('check-copy: no em dash (U+2014) found')
