export function moveItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return items
  }
  const next = items.slice()
  const [item] = next.splice(fromIndex, 1)
  if (item === undefined) return items
  next.splice(toIndex, 0, item)
  return next
}

export function reorderVisualIndex(index: number, fromIndex: number, toIndex: number): number {
  if (index === fromIndex) return toIndex
  if (fromIndex < toIndex && index > fromIndex && index <= toIndex) return index - 1
  if (fromIndex > toIndex && index >= toIndex && index < fromIndex) return index + 1
  return index
}

export function slotIndexAtPoint(
  slots: Array<{ left: number; right: number; top: number; bottom: number }>,
  x: number,
  y: number,
): number {
  const hit = slots.findIndex((slot) => x >= slot.left && x <= slot.right && y >= slot.top && y <= slot.bottom)
  if (hit >= 0) return hit
  if (!slots.length) return -1
  let nearest = 0
  let best = Number.POSITIVE_INFINITY
  for (let index = 0; index < slots.length; index += 1) {
    const slot = slots[index]
    if (!slot) continue
    const cx = (slot.left + slot.right) / 2
    const cy = (slot.top + slot.bottom) / 2
    const distance = (cx - x) ** 2 + (cy - y) ** 2
    if (distance < best) {
      best = distance
      nearest = index
    }
  }
  return nearest
}
