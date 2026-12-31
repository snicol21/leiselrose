const COLOR_SCHEME = '<meta name="color-scheme" content="dark"/>'
const STYLE_OPEN = '<style id="lr-critical-launch"'
const SCRIPT_OPEN = '<script id="lr-app-launch"'

function extractTag(html: string, open: string, close: string): string | null {
  const start = html.indexOf(open)
  if (start < 0) return null
  const end = html.indexOf(close, start)
  if (end < 0) return null
  return html.slice(start, end + close.length)
}

function extractViewport(html: string): string | null {
  const match = html.match(/<meta name="viewport"[^>]*>/)
  return match ? match[0] : null
}

function deferLaunchStylesheets(html: string): string {
  return html.replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, (tag) => {
    if (/\bmedia=/.test(tag) || tag.includes('data-lr-launch-css')) return tag
    const deferred = tag.replace(/\/?>$/, (end) => {
      const closer = end.startsWith('/') ? '/>' : '>'
      return ` media="print" onload="this.media='all';this.onload=null"${closer}`
    })
    return deferred
  })
}

export function promoteLaunchHead(html: string): string {
  if (!html.includes('<head>')) return html

  let next = html
  const styleTag = extractTag(next, STYLE_OPEN, '</style>')
  if (!styleTag) return html
  const scriptTag = extractTag(next, SCRIPT_OPEN, '</script>')
  const viewportTag = extractViewport(next)

  const schemeStart = next.indexOf('<meta name="color-scheme"')
  let schemeTag = COLOR_SCHEME
  if (schemeStart >= 0) {
    const schemeEnd = next.indexOf('>', schemeStart)
    if (schemeEnd > schemeStart) schemeTag = next.slice(schemeStart, schemeEnd + 1)
  }

  next = next.replace(styleTag, '')
  if (scriptTag) next = next.replace(scriptTag, '')
  if (viewportTag) next = next.replace(viewportTag, '')
  if (schemeStart >= 0) next = next.replace(schemeTag, '')

  const open = next.indexOf('<head>')
  if (open < 0) return html
  const at = open + '<head>'.length
  const promoted = `${next.slice(0, at)}${schemeTag}${viewportTag ?? ''}${styleTag}${scriptTag ?? ''}${next.slice(at)}`
  return deferLaunchStylesheets(promoted)
}
