const FRAMEWORK_DEFAULT_EXPORT = [
  /(^|\/)src\/app\/(.*\/)?(page|layout|template|loading|error|not-found|default|route|manifest|robots|sitemap|icon|apple-icon|opengraph-image|twitter-image|global-error|forbidden|unauthorized)\.(t|j)sx?$/,
  /(^|\/)src\/(proxy|middleware|instrumentation|instrumentation-client)\.(t|j)s$/,
  /(^|\/)(next|playwright|playwright\..+|vitest\.config)\.(config\.)?(t|j|mt)s$/,
  /(^|\/)src\/payload\.config\.ts$/,
  /(^|\/)eslint\.config\.mjs$/,
  /(^|\/)lint-staged\.config\.mjs$/,
  /(^|\/)eslint-rules\/index\.mjs$/,
]

function filenameOf(context) {
  return context.filename.replaceAll('\\', '/')
}

function isFrameworkDefaultExport(filename) {
  return FRAMEWORK_DEFAULT_EXPORT.some((pattern) => pattern.test(filename))
}

const noComments = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Ban comments in source so agents cannot hide workarounds in prose.',
    },
    schema: [],
    messages: {
      noComments:
        'Delete this comment. Put the behavior in names, types, tests, or a lint rule. Do not leave eslint-disable, @ts-ignore, or @ts-expect-error. If a tool directive is required, encode it in config instead of a comment.',
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type === 'Shebang') continue
          context.report({ loc: comment.loc, messageId: 'noComments' })
        }
      },
    }
  },
}

const noDefaultExport = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Ban default exports except where Next.js, Payload, or test configs require them.',
    },
    schema: [],
    messages: {
      named:
        'Replace this default export with a named export. Keep default exports only in Next.js route files, Payload config, and tool config files that the framework loads by default.',
    },
  },
  create(context) {
    const filename = filenameOf(context)
    if (isFrameworkDefaultExport(filename)) return {}
    return {
      ExportDefaultDeclaration(node) {
        context.report({ node, messageId: 'named' })
      },
    }
  },
}

const NAV_REGION_FILE =
  /(^|\/)src\/components\/(SiteHeaderClient|StudioNav|SiteFooterClient)\.(t|j)sx$/

const navRegionLinks = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Require NavLink in header, drawer, Studio nav, More sheet, and footer nav.',
    },
    schema: [],
    messages: {
      useNavLink:
        'Use NavLink from @/components/NavLink in this nav region so the shared nav scroll intent runs. Do not use next/link or a raw <a>.',
    },
  },
  create(context) {
    const filename = filenameOf(context)
    if (!NAV_REGION_FILE.test(filename)) return {}
    return {
      ImportDeclaration(node) {
        if (node.source.value === 'next/link') {
          context.report({ node, messageId: 'useNavLink' })
        }
      },
      JSXOpeningElement(node) {
        const name = node.name
        if (name.type === 'JSXIdentifier' && (name.name === 'Link' || name.name === 'a')) {
          context.report({ node, messageId: 'useNavLink' })
        }
      },
    }
  },
}

const plugin = {
  meta: { name: 'leiselrose', version: '1.0.0' },
  rules: {
    'no-comments': noComments,
    'no-default-export': noDefaultExport,
    'nav-region-links': navRegionLinks,
  },
}

export default plugin
