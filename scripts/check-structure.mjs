#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { walkRepo } from './walk-repo.mjs'
import {
  criticalChromeCssViolations,
  extractCriticalLaunchCss,
  formatCriticalChromeCssViolations,
} from './critical-chrome-css.mjs'
import { collectTsCommentRanges, scriptKind } from './ts-comments.mjs'
import ts from 'typescript'
import {
  inviteLinkReplySmsBody,
  inviteSmsBody,
  receiptSmsBody,
  referralAdminSmsBody,
  reminderSmsBody,
  welcomeInviteFallbackSmsBody,
  welcomeInviteSmsBody,
} from '../src/lib/sms-templates.ts'
import { loginCodeSmsBody } from '../src/lib/sms-templates.ts'

const ROOT = path.resolve(import.meta.dirname, '..')
const EM_DASH = '\u2014'
const BRAND_HASHES = {
  'public/brand/leisel-rose-wordmark.png':
    'ac706e705ee095b15773ff89b4eb7b1c8e78bbc58135bf8dba5d98916fe3ffdb',
  'public/icons/icon-512.png':
    '35e6bd81d8ff7e5ef27244886d4125fd52ec9e43abafe6329048a73f65f2b4dd',
}
const FORCED_CAPS = new Set(['Gel-X', '3D', 'Y2K', 'BIAB'])
const PROPER_NOUNS = new Set([
  'Leisel',
  'Rose',
  'Lookbook',
  'SMS',
  'Studio',
  'Venmo',
  'iPhone',
  'iOS',
  'PWA',
  'OTP',
  'QR',
])
const SKIP_FILES = new Set([
  'pnpm-lock.yaml',
  'payload-types.ts',
  'payload-generated-schema.ts',
  'importMap.js',
  'next-env.d.ts',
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
const SERVICE_NAMES = ['Gel-X', 'BIAB', 'acrylic', 'builder gel', 'hard gel']

const failures = []

function fail(message) {
  failures.push(message)
}

function repoFiles() {
  return walkRepo(ROOT).filter((file) => !SKIP_FILES.has(path.basename(file)))
}

function rel(file) {
  return path.relative(ROOT, file)
}

function collectTsComments(file, text) {
  return collectTsCommentRanges(file, text).map((range) => ({
    pos: range.pos,
    text: text.slice(range.pos, range.end),
  }))
}

function lineOf(text, pos) {
  return text.slice(0, pos).split('\n').length
}

function isTitleCaseWord(word) {
  const cleaned = word.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9+-]+$/g, '')
  if (!cleaned) return false
  if (FORCED_CAPS.has(cleaned) || PROPER_NOUNS.has(cleaned)) return false
  if (cleaned === 'ITEST' || cleaned === 'Test') return false
  if (cleaned.length === 1) return false
  if (!/^[A-Za-z]/.test(cleaned)) return false
  return cleaned[0] === cleaned[0].toUpperCase() && cleaned.slice(1) === cleaned.slice(1).toLowerCase()
}

function sentenceCaseIssue(value) {
  const sentences = value
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
  const later = []
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/).filter((word) => /[A-Za-z]/.test(word))
    later.push(...words.slice(1).filter(isTitleCaseWord))
  }
  if (!later.length) return null
  return later.join(', ')
}

function jsxTagName(node) {
  if (ts.isIdentifier(node)) return node.text
  return ''
}

function jsxTextContent(node) {
  if (ts.isJsxText(node)) return node.getText()
  if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
    return node.children.map(jsxTextContent).join(' ')
  }
  return ''
}

function scanUiCopy(file, text) {
  if (!file.endsWith('.tsx')) return
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind(file))
  const visit = (node) => {
    if (ts.isJsxElement(node)) {
      const tag = jsxTagName(node.openingElement.tagName)
      if (/^(h[1-6]|button|label|legend)$/.test(tag)) {
        const value = jsxTextContent(node).replace(/\s+/g, ' ').trim()
        const issue = value ? sentenceCaseIssue(value) : null
        if (issue) {
          fail(
            `${rel(file)}: sentence case required for headings, buttons, and labels. Rewrite "${value}" so only the first word is capitalized, keeping Gel-X, 3D, Y2K, BIAB, and proper nouns. Title Case words: ${issue}.`,
          )
        }
      }
    }
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name)) {
      if (node.name.text === 'aria-label' || node.name.text === 'placeholder') {
        const init = node.initializer
        const value =
          init && ts.isStringLiteral(init)
            ? init.text
            : init && ts.isJsxExpression(init) && init.expression && ts.isStringLiteral(init.expression)
              ? init.expression.text
              : ''
        const issue = value ? sentenceCaseIssue(value) : null
        if (issue) {
          fail(
            `${rel(file)}: sentence case required for headings, buttons, and labels. Rewrite "${value}" so only the first word is capitalized, keeping Gel-X, 3D, Y2K, BIAB, and proper nouns. Title Case words: ${issue}.`,
          )
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
}

for (const [asset, expected] of Object.entries(BRAND_HASHES)) {
  const full = path.join(ROOT, asset)
  const hash = createHash('sha256').update(readFileSync(full)).digest('hex')
  if (hash !== expected) {
    fail(
      `${asset} must stay byte-identical. Restore the locked file. Expected sha256 ${expected}, found ${hash}.`,
    )
  }
}

const files = repoFiles()
for (const file of files) {
  const ext = path.extname(file)
  const name = path.basename(file)
  if (!TEXT_EXT.has(ext) && name !== 'AGENTS.md' && name !== 'README.md') continue
  if (statSync(file).size > 2_000_000) continue
  const text = readFileSync(file, 'utf8')
  if (text.includes(EM_DASH)) {
    const lines = text.split('\n')
    lines.forEach((line, index) => {
      if (line.includes(EM_DASH)) {
        fail(
          `${rel(file)}:${index + 1}: replace the em dash (U+2014) with a comma, colon, period, or parentheses.`,
        )
      }
    })
  }

  if (['.ts', '.tsx', '.js', '.mjs', '.cjs', '.jsx'].includes(ext)) {
    if (rel(file).startsWith(`src/app/(payload)/`)) continue
    for (const comment of collectTsComments(file, text)) {
      fail(
        `${rel(file)}:${lineOf(text, comment.pos)}: delete this comment. Encode the constraint in types, tests, or lint. Comment: ${comment.text.slice(0, 80).replace(/\n/g, ' ')}`,
      )
    }
  }

  if (ext === '.css') {
    const cssComments = text.match(/\/\*[\s\S]*?\*\//g) || []
    for (const comment of cssComments) {
      fail(
        `${rel(file)}: delete this CSS comment. Keep the rule and encode any constraint in a unit test. Comment: ${comment.slice(0, 80).replace(/\n/g, ' ')}`,
      )
    }
  }

  if (ext === '.html') {
    if (/<!--/.test(text)) {
      fail(`${rel(file)}: delete HTML comments. Keep the markup and encode constraints in tests.`)
    }
  }

  if (file.endsWith('.tsx')) scanUiCopy(file, text)
}

const greeting = 'Hi Avery!'
const greeted = [
  ['inviteSmsBody', inviteSmsBody('https://leiselrose.com/login', { firstName: 'Avery' })],
  ['welcomeInviteSmsBody', welcomeInviteSmsBody({ firstName: 'Avery' })],
  ['welcomeInviteFallbackSmsBody', welcomeInviteFallbackSmsBody({ firstName: 'Avery' })],
  ['inviteLinkReplySmsBody', inviteLinkReplySmsBody({ firstName: 'Avery' })],
  ['reminderSmsBody', reminderSmsBody('2026-12-26T18:00:00.000Z', { firstName: 'Avery' })],
  ['receiptSmsBody', receiptSmsBody('tok_1234567890abcd', 'Peach set', { firstName: 'Avery' })],
  [
    'referralAdminSmsBody',
    referralAdminSmsBody({
      admin: { firstName: 'Avery' },
      referrerName: 'Sarah',
      friendName: 'Maya',
    }),
  ],
]
for (const [name, body] of greeted) {
  if (!body.startsWith(greeting)) {
    fail(
      `${name} must open with "Hi {FirstName}!". Use clientGreeting(person) as the first sentence.`,
    )
  }
}

const reminder = reminderSmsBody('2026-12-26T18:00:00.000Z', { firstName: 'Avery' })
for (const service of SERVICE_NAMES) {
  if (reminder.toLowerCase().includes(service.toLowerCase())) {
    fail(
      `reminderSmsBody must never name the service. Remove "${service}" and keep "nail appointment".`,
    )
  }
}
if (/your "[^"]+" set/i.test(reminder) || /for your .+ set/i.test(reminder)) {
  fail('reminderSmsBody must never name the set or service. Keep "your nail appointment".')
}

const login = loginCodeSmsBody('123456')
if (!login.includes('sign-in code')) {
  fail('loginCodeSmsBody must keep the sign-in code sentence. Do not reuse client greeting templates here.')
}

const layout = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')
const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const PAGE_WRAPPER_SELECTOR =
  /(^|,\s*)(html|body|main|\.site-shell|\.site-scroll|\.site-main|\.page-enter|\.studio-shell)(?=[\s,{:]|$)/
for (const file of repoFiles()) {
  if (path.extname(file) !== '.css') continue
  const text = readFileSync(file, 'utf8')
  const blocks = text.split('}')
  for (const block of blocks) {
    const [selector, body] = block.split('{')
    if (!selector || !body) continue
    if (!PAGE_WRAPPER_SELECTOR.test(selector)) continue
    if (/(?:^|[^-])transform\s*:\s*(?!none\b)/.test(body) || /will-change\s*:\s*(?!auto\b)/.test(body)) {
      fail(
        `${rel(file)}: page-level wrapper "${selector.trim()}" must not set transform or will-change. Those properties unpin position:fixed chrome on iOS.`,
      )
    }
  }
}
const legalCss = readFileSync(path.join(ROOT, 'src/app/(frontend)/legal/legal.css'), 'utf8')
const privacyPage = readFileSync(path.join(ROOT, 'src/app/(frontend)/privacy/page.tsx'), 'utf8')
const termsPage = readFileSync(path.join(ROOT, 'src/app/(frontend)/terms/page.tsx'), 'utf8')
const smsPolicyPage = readFileSync(path.join(ROOT, 'src/app/(frontend)/sms-policy/page.tsx'), 'utf8')
if (!layout.includes('className="skip-link"') || !layout.includes('href="#main"')) {
  fail('src/app/(frontend)/layout.tsx must keep the skip link <a className="skip-link" href="#main">.')
}
if (!css.includes('.skip-link:focus-visible {') || css.includes('.skip-link:focus,')) {
  fail(
    'Keep .skip-link visually hidden until keyboard focus. Use .skip-link:focus-visible, not :focus, and do not leave the skip link visible on pointer click.',
  )
}
if (!css.includes('clip-path: inset(50%)')) {
  fail('Hide .skip-link with clip-path: inset(50%) until :focus-visible so it stays available to keyboard users.')
}
if (!legalCss.includes('scroll-margin-top: calc(var(--header-row-height) + var(--safe-area-top) + 68px)')) {
  fail(
    'Legal headings must keep scroll-margin-top: calc(var(--header-row-height) + var(--safe-area-top) + 68px) so sticky header jumps do not cover the heading.',
  )
}
if (!legalCss.includes('.legal-page .page-title')) {
  fail('Legal page titles on /privacy, /terms, and /sms-policy must keep the sticky-header scroll-margin-top.')
}
if (!privacyPage.includes('title="Privacy policy"') || !privacyPage.includes('redirectLegacyHashes')) {
  fail('src/app/(frontend)/privacy/page.tsx must keep the Privacy policy heading and the legacy hash redirect.')
}
if (!termsPage.includes('title="Terms and photo permission"')) {
  fail('src/app/(frontend)/terms/page.tsx must keep the Terms and photo permission heading.')
}
if (!smsPolicyPage.includes('title="SMS policy"')) {
  fail('src/app/(frontend)/sms-policy/page.tsx must keep the SMS policy heading.')
}

const criticalLaunchSource = readFileSync(path.join(ROOT, 'src/components/CriticalLaunchHead.tsx'), 'utf8')
const criticalLaunchCss = extractCriticalLaunchCss(criticalLaunchSource)
if (!criticalLaunchCss) {
  fail('src/components/CriticalLaunchHead.tsx must keep the CRITICAL_LAUNCH_CSS template.')
} else {
  for (const message of formatCriticalChromeCssViolations(criticalChromeCssViolations(criticalLaunchCss))) {
    fail(message)
  }
}

if (failures.length) {
  console.error('check-structure failed:')
  for (const item of failures) console.error(`  ${item}`)
  process.exit(1)
}

console.log(
  'check-structure: comments, copy, brand hashes, SMS, skip-link, sticky-header, and critical chrome CSS invariants hold',
)
