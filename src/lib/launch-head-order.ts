const COLOR_SCHEME = '<meta name="color-scheme" content="dark"/>'
const STYLE_OPEN = '<style id="lr-critical-launch"'

export function promoteLaunchHead(html: string): string {
  if (!html.includes('<head>')) return html

  let next = html
  const styleStart = next.indexOf(STYLE_OPEN)
  if (styleStart < 0) return html
  const styleEnd = next.indexOf('</style>', styleStart)
  if (styleEnd < 0) return html
  const styleTag = next.slice(styleStart, styleEnd + '</style>'.length)

  const schemeStart = next.indexOf('<meta name="color-scheme"')
  let schemeTag = COLOR_SCHEME
  if (schemeStart >= 0) {
    const schemeEnd = next.indexOf('>', schemeStart)
    if (schemeEnd > schemeStart) schemeTag = next.slice(schemeStart, schemeEnd + 1)
  }

  next = next.replace(styleTag, '')
  if (schemeStart >= 0) next = next.replace(schemeTag, '')

  const open = next.indexOf('<head>')
  if (open < 0) return html
  const at = open + '<head>'.length
  return `${next.slice(0, at)}${schemeTag}${styleTag}${next.slice(at)}`
}
