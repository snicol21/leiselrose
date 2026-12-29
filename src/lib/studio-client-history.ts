import { formatShortDate } from './analytics'

const CLIENT_RECENT_SET_THUMB_LIMIT = 4

export type ClientNailHistorySetInput = {
  id: number
  title: string
  completedAt?: string | null
  createdAt?: string | null
  priceCents?: number | null
  tipCents?: number | null
  thumbnailUrl?: string | null
  thumbnailMimeType?: string | null
  thumbnailBlurDataURL?: string | null
  thumbnailDominantColor?: string | null
  photos?: Array<{
    url?: string | null
    thumbUrl?: string | null
    cardUrl?: string | null
    mimeType?: string | null
    filename?: string | null
    blurDataURL?: string | null
    dominantColor?: string | null
  } | null> | null
  clientId?: number | null
}

type ClientRecentSetThumb = {
  id: number
  title: string
  thumbnailUrl: string
  thumbnailMimeType?: string | null
  thumbnailBlurDataURL?: string | null
  thumbnailDominantColor?: string | null
}

export type ClientNailHistory = {
  setCount: number
  lastSetAt: string | null
  totalCents: number
  recentSets: ClientRecentSetThumb[]
  remainingCount: number
}

function setDateValue(set: ClientNailHistorySetInput): string | null {
  return set.completedAt || set.createdAt || null
}

function setTimestamp(set: ClientNailHistorySetInput): number {
  const value = setDateValue(set)
  if (!value) return 0
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? 0 : time
}

function thumbnailOf(set: ClientNailHistorySetInput): {
  url: string
  mimeType?: string | null
  blurDataURL?: string | null
  dominantColor?: string | null
} | null {
  if (set.thumbnailUrl) {
    return {
      url: set.thumbnailUrl,
      mimeType: set.thumbnailMimeType,
      blurDataURL: set.thumbnailBlurDataURL,
      dominantColor: set.thumbnailDominantColor,
    }
  }
  const photo = (set.photos || []).find((item) => item?.thumbUrl || item?.cardUrl || item?.url)
  const url = photo?.thumbUrl || photo?.cardUrl || photo?.url
  if (!url) return null
  return {
    url,
    mimeType: photo?.mimeType,
    blurDataURL: photo?.blurDataURL,
    dominantColor: photo?.dominantColor,
  }
}

export function emptyClientNailHistory(): ClientNailHistory {
  return {
    setCount: 0,
    lastSetAt: null,
    totalCents: 0,
    recentSets: [],
    remainingCount: 0,
  }
}

export function clientNailHistory(sets: ClientNailHistorySetInput[]): ClientNailHistory {
  const sorted = [...sets].sort((a, b) => setTimestamp(b) - setTimestamp(a) || b.id - a.id)
  const recentSets: ClientRecentSetThumb[] = []
  for (const set of sorted) {
    if (recentSets.length >= CLIENT_RECENT_SET_THUMB_LIMIT) break
    const thumbnail = thumbnailOf(set)
    if (!thumbnail) continue
    recentSets.push({
      id: set.id,
      title: set.title,
      thumbnailUrl: thumbnail.url,
      ...(thumbnail.mimeType ? { thumbnailMimeType: thumbnail.mimeType } : {}),
      ...(thumbnail.blurDataURL ? { thumbnailBlurDataURL: thumbnail.blurDataURL } : {}),
      ...(thumbnail.dominantColor ? { thumbnailDominantColor: thumbnail.dominantColor } : {}),
    })
  }

  return {
    setCount: sets.length,
    lastSetAt: sorted[0] ? setDateValue(sorted[0]) : null,
    totalCents: sets.reduce(
      (sum, set) => sum + Math.max(0, set.priceCents || 0) + Math.max(0, set.tipCents || 0),
      0,
    ),
    recentSets,
    remainingCount: Math.max(0, sets.length - recentSets.length),
  }
}

export function groupClientNailHistory(
  sets: ClientNailHistorySetInput[],
): Map<number, ClientNailHistory> {
  const grouped = new Map<number, ClientNailHistorySetInput[]>()
  for (const set of sets) {
    if (set.clientId == null) continue
    const list = grouped.get(set.clientId) || []
    list.push(set)
    grouped.set(set.clientId, list)
  }

  const result = new Map<number, ClientNailHistory>()
  for (const [clientId, clientSets] of grouped) {
    result.set(clientId, clientNailHistory(clientSets))
  }
  return result
}

export function formatClientSpend(cents: number): string | null {
  const safe = Math.max(0, Math.round(cents || 0))
  if (!safe) return null
  if (safe % 100 === 0) return `$${safe / 100}`
  return `$${(safe / 100).toFixed(2)}`
}

export function formatClientNailHistorySummary(
  history: Pick<ClientNailHistory, 'setCount' | 'lastSetAt' | 'totalCents'>,
): string {
  if (history.setCount === 0) return 'No sets yet'

  const parts: string[] = []
  if (history.lastSetAt) {
    const shortDate = formatShortDate(history.lastSetAt)
    if (shortDate) parts.push(`Last set ${shortDate}`)
  }
  parts.push(history.setCount === 1 ? '1 set' : `${history.setCount} sets`)
  const spend = formatClientSpend(history.totalCents)
  if (spend) parts.push(spend)
  return parts.join(' · ')
}
