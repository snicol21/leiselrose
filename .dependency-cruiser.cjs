const fs = require('node:fs')
const path = require('node:path')

const ROOT = __dirname
const SRC = path.join(ROOT, 'src')
const USE_CLIENT = /^(?:\uFEFF)?(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n]*\n)*['"]use client['"]/

function toPosix(filePath) {
  return filePath.split(path.sep).join('/')
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function walkFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(full, acc)
      continue
    }
    if (/\.(?:[cm]?[jt]sx?|css)$/.test(entry.name)) acc.push(full)
  }
  return acc
}

function isUseClientFile(filePath) {
  const text = fs.readFileSync(filePath, 'utf8')
  return USE_CLIENT.test(text)
}

function appRouteSegment(relPath) {
  const withoutRoot = relPath.replace(/^src\/app\//, '')
  const parts = withoutRoot.split('/')
  parts.pop()
  return parts
    .filter((part) => !(part.startsWith('(') && part.endsWith(')')))
    .filter((part) => !part.startsWith('['))
    .join('/')
}

function isAncestorSegment(ancestor, segment) {
  if (!ancestor) return true
  return segment === ancestor || segment.startsWith(`${ancestor}/`)
}

function clientModulePath() {
  const files = walkFiles(SRC)
    .filter(isUseClientFile)
    .map((filePath) => toPosix(path.relative(ROOT, filePath)))
    .sort()
  if (!files.length) return '^$'
  return `^(?:${files.map(escapeRegExp).join('|')})$`
}

function crossRouteSegmentRules() {
  const files = walkFiles(path.join(SRC, 'app')).map((filePath) =>
    toPosix(path.relative(ROOT, filePath)),
  )
  const bySegment = new Map()
  const cssBySegment = new Map()
  for (const file of files) {
    const segment = appRouteSegment(file)
    const list = bySegment.get(segment) || []
    list.push(file)
    bySegment.set(segment, list)
    if (file.endsWith('.css')) {
      const cssList = cssBySegment.get(segment) || []
      cssList.push(file)
      cssBySegment.set(segment, cssList)
    }
  }
  return [...bySegment.entries()].map(([segment, segmentFiles]) => {
    const allowed = new Set(segmentFiles)
    for (const [cssSegment, cssFiles] of cssBySegment.entries()) {
      if (isAncestorSegment(cssSegment, segment)) {
        for (const cssFile of cssFiles) allowed.add(cssFile)
      }
    }
    if (segment === '') {
      allowed.add('src/app/(payload)/admin/importMap.js')
    }
    const allowedPath = `^(?:${[...allowed].map(escapeRegExp).join('|')})$`
    const fromFiles = segmentFiles.filter((file) => !file.endsWith('.css'))
    const fromPath = fromFiles.length
      ? `^(?:${fromFiles.map(escapeRegExp).join('|')})$`
      : '^$'
    return {
      name: 'no-cross-route-segment-imports',
      comment: `Files in src/app route segment "${segment || '(shared root)'}" must not import private modules from another route segment. Share UI through src/components or src/lib. Ancestor and shared-root CSS stay allowed. Payload generated layout may import admin/importMap.js.`,
      severity: 'error',
      from: { path: fromPath },
      to: {
        path: '^src/app/',
        pathNot: allowedPath,
      },
    }
  })
}

const SERVER_ONLY_PATH = [
  '(^|/)node_modules/payload(/|$)',
  '(^|/)node_modules/@payloadcms/',
  '(^|/)node_modules/@neondatabase/',
  '(^|/)node_modules/twilio(/|$)',
  '(^|/)node_modules/resend(/|$)',
  '(^|/)node_modules/pg(/|$)',
  '(^|/)node_modules/postgres(/|$)',
  '(^|/)node_modules/@vercel/blob/(?!dist/client|client)',
  '(^|/)node_modules/server-only(/|$)',
  '^src/collections/',
  '^src/globals/',
  '^src/payload\\.config\\.ts$',
  '^(?:node:)?(?:fs|crypto|child_process|os|net|tls|dgram|dns|cluster|worker_threads|module|inspector)(?:/|$)',
].join('|')

module.exports = {
  forbidden: [
    {
      name: 'no-client-imports-server-only',
      comment:
        'Client modules (top-level use client) must not reach server-only code, including through src/lib. Server-only means payload, @payloadcms, db clients, twilio, resend, Node built-ins such as fs/crypto/child_process, src/collections, src/globals, payload.config.ts, and modules that import those.',
      severity: 'error',
      from: { path: clientModulePath() },
      to: {
        path: SERVER_ONLY_PATH,
        reachable: true,
      },
    },
    {
      name: 'no-lib-imports-app-or-components',
      comment: 'src/lib must not import from src/app or src/components.',
      severity: 'error',
      from: { path: '^src/lib/' },
      to: { path: '^src/(?:app|components)/' },
    },
    {
      name: 'no-circular',
      comment:
        'No circular dependencies in src. Type-only edges stay visible because tsPreCompilationDeps is on. If a cycle exists only through type-only imports, allow that cycle with viaOnly.dependencyTypesNot and record the files in the pull request.',
      severity: 'error',
      from: { path: '^src/' },
      to: { circular: true },
    },
    ...crossRouteSegmentRules(),
  ],
  options: {
    doNotFollow: {
      path: 'node_modules',
    },
    exclude: {
      path: ['(^|/)\\.next/', '(^|/)coverage/', '^src/payload-generated-schema\\.ts$', '^tests/'],
    },
    tsPreCompilationDeps: true,
    tsConfig: {
      fileName: 'tsconfig.json',
    },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
    reporterOptions: {
      text: {
        highlightFocused: true,
      },
    },
  },
}
