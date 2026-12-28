import { isNailSetTag } from './constants'
import { parseTags } from './freeform-tags'
import { dollarsToCents } from './studio-sets'
import { parseStudioDirectMediaList, type StudioDirectMediaRef } from './studio-blob'

export type StudioSetWriteFields = {
  clientRaw: string
  clientId: number | null
  title: string
  completedAt: string
  priceCents: number | null
  tipCents: number | null
  shape: string
  length: string
  technique: string
  colorTags: { tag: string }[]
  vibeTags: { tag: string }[]
  tags: string[]
  notes: string
  featuredInLookbook: boolean
  leiselsPick: boolean
  sendReceiptSms: boolean
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function checkboxOn(value: unknown): boolean {
  return value === true || value === 'on' || value === 'true' || value === '1'
}

export function studioSetWriteFieldsFromForm(form: FormData): StudioSetWriteFields {
  const clientRaw = String(form.get('clientId') || '').trim()
  const clientId = clientRaw ? Number(clientRaw) : null
  return {
    clientRaw,
    clientId,
    title: String(form.get('title') || '').trim(),
    completedAt: String(form.get('completedAt') || new Date().toISOString()),
    priceCents: dollarsToCents(form.get('price') || 0),
    tipCents: dollarsToCents(form.get('tip') || 0),
    shape: String(form.get('shape') || ''),
    length: String(form.get('length') || ''),
    technique: String(form.get('technique') || ''),
    colorTags: parseTags(form.get('colorTags')),
    vibeTags: parseTags(form.get('vibeTags')),
    tags: form
      .getAll('tags')
      .map((value) => String(value))
      .filter(isNailSetTag),
    notes: String(form.get('notes') || ''),
    featuredInLookbook: form.get('featuredInLookbook') === 'on',
    leiselsPick: form.get('leiselsPick') === 'on',
    sendReceiptSms: form.get('sendReceiptSms') === 'on',
  }
}

export function studioSetWriteFieldsFromJson(body: unknown): StudioSetWriteFields {
  const data = asRecord(body)
  const clientRaw = String(data.clientId || '').trim()
  const clientId = clientRaw ? Number(clientRaw) : null
  const tags = Array.isArray(data.tags) ? data.tags.map((value) => String(value)).filter(isNailSetTag) : []
  return {
    clientRaw,
    clientId,
    title: String(data.title || '').trim(),
    completedAt: String(data.completedAt || new Date().toISOString()),
    priceCents: dollarsToCents(data.price ?? 0),
    tipCents: dollarsToCents(data.tip ?? 0),
    shape: String(data.shape || ''),
    length: String(data.length || ''),
    technique: String(data.technique || ''),
    colorTags: parseTags(typeof data.colorTags === 'string' ? data.colorTags : Array.isArray(data.colorTags) ? data.colorTags.join(',') : ''),
    vibeTags: parseTags(typeof data.vibeTags === 'string' ? data.vibeTags : Array.isArray(data.vibeTags) ? data.vibeTags.join(',') : ''),
    tags,
    notes: String(data.notes || ''),
    featuredInLookbook: checkboxOn(data.featuredInLookbook),
    leiselsPick: checkboxOn(data.leiselsPick),
    sendReceiptSms: checkboxOn(data.sendReceiptSms),
  }
}

export function studioSetCreateJsonFromForm(form: FormData, media: StudioDirectMediaRef[]) {
  const fields = studioSetWriteFieldsFromForm(form)
  return {
    clientId: fields.clientRaw,
    title: fields.title,
    completedAt: fields.completedAt,
    price: String(form.get('price') || ''),
    tip: String(form.get('tip') || ''),
    shape: fields.shape,
    length: fields.length,
    technique: fields.technique,
    colorTags: String(form.get('colorTags') || ''),
    vibeTags: String(form.get('vibeTags') || ''),
    tags: fields.tags,
    notes: fields.notes,
    featuredInLookbook: fields.featuredInLookbook,
    leiselsPick: fields.leiselsPick,
    sendReceiptSms: fields.sendReceiptSms,
    media,
  }
}

export function mediaFromStudioJson(body: unknown): StudioDirectMediaRef[] | null {
  return parseStudioDirectMediaList(asRecord(body).media)
}

export function requestWantsJson(request: Request): boolean {
  return (request.headers.get('content-type') || '').toLowerCase().includes('application/json')
}
