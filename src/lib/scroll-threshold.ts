import { getScrollRootElement, getScrollTop, subscribeActiveScroll } from '@/lib/scroll-root'

export function subscribeScrollThreshold(
  threshold: number,
  onChange: (passed: boolean) => void,
): () => void {
  let ticking = false
  let last: boolean | null = null

  const update = () => {
    ticking = false
    const next = getScrollTop() > threshold
    if (next === last) return
    last = next
    onChange(next)
  }

  const onScroll = () => {
    if (ticking) return
    ticking = true
    window.requestAnimationFrame(update)
  }

  update()
  const unsubscribe = subscribeActiveScroll(onScroll)
  window.addEventListener('resize', onScroll)
  return () => {
    unsubscribe()
    window.removeEventListener('resize', onScroll)
  }
}

export function observeScrollMarker(
  marker: Element | null,
  onChange: (passed: boolean) => void,
): () => void {
  if (!marker || typeof IntersectionObserver === 'undefined') {
    return () => undefined
  }
  const observer = new IntersectionObserver(
    ([entry]) => {
      onChange(!entry.isIntersecting)
    },
    { threshold: 0, root: getScrollRootElement() },
  )
  observer.observe(marker)
  return () => observer.disconnect()
}
