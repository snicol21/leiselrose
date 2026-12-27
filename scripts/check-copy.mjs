#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const EM_DASH = '\u2014'
const SKIP_DIRS = new Set([
  '.git',
  '.next',
  'coverage',
  'media',
  'node_modules',
  'playwright-report',
  'test-results',
])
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

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      if (entry.name.startsWith('.') && entry.name !== '.cursor' && entry.name !== '.github') continue
      walk(full, files)
      continue
    }
    if (!entry.isFile()) continue
    if (SKIP_FILES.has(entry.name)) continue
    const ext = path.extname(entry.name)
    if (!TEXT_EXT.has(ext) && entry.name !== 'AGENTS.md' && entry.name !== 'README.md') continue
    files.push(full)
  }
  return files
}

const hits = []
for (const file of walk(ROOT)) {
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
