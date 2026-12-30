#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { walkRepo } from './walk-repo.mjs'
import { collectTsCommentRanges } from './ts-comments.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const SKIP_FILES = new Set(['payload-types.ts', 'payload-generated-schema.ts', 'importMap.js', 'next-env.d.ts'])

function collectCommentRanges(file, text) {
  return collectTsCommentRanges(file, text).sort((a, b) => b.pos - a.pos)
}

function stripJs(file, text) {
  let next = text
  if (next.startsWith('#!')) {
    const nl = next.indexOf('\n')
    const shebang = nl === -1 ? next : next.slice(0, nl + 1)
    const rest = nl === -1 ? '' : next.slice(nl + 1)
    return shebang + stripJs(file, rest)
  }
  for (const range of collectCommentRanges(file, next)) {
    let start = range.pos
    let end = range.end
    const before = next.slice(0, start)
    const after = next.slice(end)
    const jsxOpen = before.match(/\{\s*$/)
    const jsxClose = after.match(/^\s*\}/)
    if (jsxOpen && jsxClose) {
      start -= jsxOpen[0].length
      end += jsxClose[0].length
    }
    next = next.slice(0, start) + next.slice(end)
  }
  next = next.replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '')
  next = next
    .split('\n')
    .filter((line) => !/^\s*\/\//.test(line))
    .join('\n')
  return next.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n')
}

function stripCss(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n')
}

function stripHtml(text) {
  return text.replace(/<!--[\s\S]*?-->/g, '')
}

let changed = 0
for (const file of walkRepo(ROOT)) {
  if (SKIP_FILES.has(path.basename(file))) continue
  const rel = path.relative(ROOT, file)
  if (rel.startsWith(`src/app/(payload)/`)) continue
  const ext = path.extname(file)
  const original = readFileSync(file, 'utf8')
  let next = original
  if (['.ts', '.tsx', '.js', '.mjs', '.cjs', '.jsx'].includes(ext)) next = stripJs(file, original)
  else if (ext === '.css') next = stripCss(original)
  else if (ext === '.html') next = stripHtml(original)
  else continue
  if (next !== original) {
    writeFileSync(file, next)
    changed += 1
    console.log(`stripped ${rel}`)
  }
}
console.log(`strip-comments: updated ${changed} files`)
