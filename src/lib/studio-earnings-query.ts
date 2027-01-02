import type { Payload, Where } from 'payload'
import {
  computeStudioAnalytics,
  groupStudioEarningsByMonth,
  pageStudioEarningsMonthKeys,
  studioEarningsMonthKeys,
  studioEarningsMonthTotals,
  studioMonthKey,
  studioMonthRange,
  STUDIO_EARNINGS_MONTH_PAGE_SIZE,
  type StudioAnalytics,
  type StudioEarningsMonth,
} from '@/lib/analytics'
import { getFirstName } from '@/lib/names'
import { getPayloadClient } from '@/lib/payload'
import { highestMonthKey } from '@/lib/rose-draw'
import type { NailSet, User } from '@/payload-types'

const EARNINGS_FETCH_LIMIT = 200

export type StudioEarningsMonthPage = {
  months: StudioEarningsMonth[]
  nextOffset: number
  hasMore: boolean
  currentMonthKey: string
  bestMonthKey: string | null
}

function clientFirstNameOf(set: NailSet): string {
  if (set.client && typeof set.client === 'object') {
    return getFirstName(set.client as User) || 'Unassigned'
  }
  return 'Unassigned'
}

function clientIdOf(set: NailSet): string {
  if (set.client == null) return ''
  return String(typeof set.client === 'object' ? set.client.id : set.client)
}

async function findAllNailSets(
  payload: Payload,
  depth: 0 | 1,
  where?: Where,
): Promise<NailSet[]> {
  const docs: NailSet[] = []
  let page = 1
  while (true) {
    const result = await payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      depth,
      limit: EARNINGS_FETCH_LIMIT,
      page,
      sort: '-completedAt',
      ...(where ? { where } : {}),
    })
    docs.push(...(result.docs as NailSet[]))
    if (!result.hasNextPage) break
    page += 1
  }
  return docs
}

function analyticsFromSets(sets: NailSet[]): StudioAnalytics {
  return computeStudioAnalytics(
    sets.map((set) => ({
      clientId: clientIdOf(set),
      completedAt: set.completedAt,
      priceCents: set.priceCents || 0,
      tipCents: set.tipCents || 0,
    })),
  )
}

export async function getStudioEarningsPageData(): Promise<{
  analytics: StudioAnalytics
  earnings: StudioEarningsMonthPage
}> {
  const payload = await getPayloadClient()
  const summaries = await findAllNailSets(payload, 0)
  return {
    analytics: analyticsFromSets(summaries),
    earnings: await getStudioEarningsMonthPage({ payloadClient: payload, summaries }),
  }
}

export async function getStudioEarningsMonthPage({
  offset = 0,
  limit = STUDIO_EARNINGS_MONTH_PAGE_SIZE,
  payloadClient,
  summaries,
  now = new Date(),
}: {
  offset?: number
  limit?: number
  payloadClient?: Payload
  summaries?: NailSet[]
  now?: Date
} = {}): Promise<StudioEarningsMonthPage> {
  const payload = payloadClient || (await getPayloadClient())
  const monthSource = summaries || (await findAllNailSets(payload, 0))
  const monthKeys = studioEarningsMonthKeys(monthSource)
  const page = pageStudioEarningsMonthKeys(monthKeys, offset, limit)
  const currentMonthKey = studioMonthKey(now) || ''
  const bestMonthKey = highestMonthKey(studioEarningsMonthTotals(monthSource))

  if (!page.keys.length) {
    return { months: [], nextOffset: page.nextOffset, hasMore: false, currentMonthKey, bestMonthKey }
  }

  const newestRange = studioMonthRange(page.keys[0] || '')
  const oldestRange = studioMonthRange(page.keys[page.keys.length - 1] || '')
  if (!newestRange || !oldestRange) {
    return { months: [], nextOffset: page.nextOffset, hasMore: page.hasMore, currentMonthKey, bestMonthKey }
  }

  const sets = await findAllNailSets(payload, 1, {
    and: [
      { completedAt: { greater_than_equal: oldestRange.start } },
      { completedAt: { less_than: newestRange.end } },
    ],
  })
  const grouped = groupStudioEarningsByMonth(
    sets.map((set) => ({
      id: set.id,
      title: set.title,
      completedAt: set.completedAt,
      priceCents: set.priceCents || 0,
      tipCents: set.tipCents || 0,
      clientFirstName: clientFirstNameOf(set),
    })),
    now,
  )
  const monthsByKey = new Map(grouped.months.map((month) => [month.key, month]))

  return {
    months: page.keys.map((key) => monthsByKey.get(key)).filter((month): month is StudioEarningsMonth => Boolean(month)),
    nextOffset: page.nextOffset,
    hasMore: page.hasMore,
    currentMonthKey: grouped.currentMonthKey,
    bestMonthKey,
  }
}
