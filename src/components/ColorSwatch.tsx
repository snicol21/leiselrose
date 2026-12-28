import { colorTagSwatch, colorTagSwatchClass, colorTagSwatchStyle } from '@/lib/set-tags'

export function ColorSwatch({ tag }: { tag: string }) {
  if (!colorTagSwatch(tag)) return null
  return <span className={colorTagSwatchClass(tag)} style={colorTagSwatchStyle(tag)} aria-hidden="true" />
}
