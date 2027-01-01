const CHROME_SELECTORS = ['.floating-back', '.back-to-top', '.studio-nav', '.skip-link']

function classSelectorPattern(className) {
  const escaped = className.replace('.', '\\.')
  return new RegExp(`${escaped}(?![\\w-])`)
}

const CHROME_PATTERNS = CHROME_SELECTORS.map((name) => ({
  name,
  pattern: classSelectorPattern(name),
}))

export function extractCriticalLaunchCss(source) {
  const match = source.match(/const CRITICAL_LAUNCH_CSS = `([\s\S]*?)`/)
  if (!match) return null
  return match[1]
}

export function parseCssRules(css) {
  const rules = []
  let index = 0
  while (index < css.length) {
    const open = css.indexOf('{', index)
    if (open < 0) break
    const selector = css.slice(index, open).trim()
    if (selector.startsWith('@')) {
      index = open + 1
      continue
    }
    const close = css.indexOf('}', open)
    if (close < 0) break
    rules.push({
      selector,
      decls: css.slice(open + 1, close),
    })
    index = close + 1
  }
  return rules
}

function selectorTargetsChrome(selector) {
  return CHROME_PATTERNS.filter((entry) => entry.pattern.test(selector)).map((entry) => entry.name)
}

function isLaunchStateSelector(selector) {
  return selector.includes('data-app-launch')
}

function declarationSetsDisplayOrVisibility(decls) {
  return /(?:^|;)\s*(?:display|visibility)\s*:/.test(decls)
}

export function criticalChromeCssViolations(css) {
  const violations = []
  for (const rule of parseCssRules(css)) {
    if (!declarationSetsDisplayOrVisibility(rule.decls)) continue
    for (const part of rule.selector.split(',')) {
      const selector = part.trim()
      const targets = selectorTargetsChrome(selector)
      if (!targets.length) continue
      if (isLaunchStateSelector(selector)) continue
      violations.push({
        selector,
        targets,
        decls: rule.decls.trim(),
      })
    }
  }
  return violations
}

export function formatCriticalChromeCssViolations(violations) {
  return violations.map(
    (item) =>
      `Critical inline CSS sets display or visibility on ${item.targets.join(', ')} outside the launch state: ${item.selector}{${item.decls}}`,
  )
}
