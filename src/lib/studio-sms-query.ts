import type { Payload, Where } from 'payload'
import type { SmsMessage } from '@/payload-types'
import { getPayloadClient } from './payload'
import {
  clampStudioSmsPage,
  parseStudioSmsLogQuery,
  studioSmsPageMeta,
  type StudioSmsLogPageMeta,
  type StudioSmsLogQuery,
} from './studio-sms-log'

export type StudioSmsLogPage = StudioSmsLogPageMeta & {
  docs: SmsMessage[]
  query: StudioSmsLogQuery
}

function smsLogWhere(query: StudioSmsLogQuery): Where | undefined {
  const clauses: Where[] = []
  if (query.kind) clauses.push({ kind: { equals: query.kind } })
  if (query.status) clauses.push({ status: { equals: query.status } })
  if (query.q) {
    clauses.push({
      or: [{ toPhone: { contains: query.q } }, { body: { contains: query.q } }],
    })
  }
  if (query.id) clauses.push({ id: { equals: query.id } })
  if (!clauses.length) return undefined
  if (clauses.length === 1) return clauses[0]
  return { and: clauses }
}

async function findSmsPage(
  payload: Payload,
  query: StudioSmsLogQuery,
  page: number,
) {
  return payload.find({
    collection: 'sms-messages',
    overrideAccess: true,
    depth: 1,
    limit: query.limit,
    page,
    sort: '-sentAt',
    where: smsLogWhere(query),
  })
}

export async function getStudioSmsLogPage(input: {
  page?: unknown
  limit?: unknown
  kind?: unknown
  status?: unknown
  q?: unknown
  id?: unknown
  payloadClient?: Payload
}): Promise<StudioSmsLogPage> {
  const payload = input.payloadClient || (await getPayloadClient())
  const query = parseStudioSmsLogQuery(input)
  let result = await findSmsPage(payload, query, query.page)
  const total = result.totalDocs
  const page = clampStudioSmsPage(query.page, total, query.limit)
  if (page !== query.page) {
    result = await findSmsPage(payload, query, page)
  }
  const docs = result.docs as SmsMessage[]
  return {
    docs,
    query: { ...query, page },
    ...studioSmsPageMeta({
      total,
      page,
      limit: query.limit,
      itemCount: docs.length,
    }),
  }
}
