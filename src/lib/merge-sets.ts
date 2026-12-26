import { formatDate } from './analytics'
import { isNailSetTag, type NailSetTag } from './constants'
import { photoIdsOf, relationId } from './studio-sets'
import type { NailSet } from '@/payload-types'

export type MergeableSet = {
  id: number
  title: string
  notes: string
  completedAt: string
  shape: string
  length: string
  technique: string
  tags: string[]
  colorTags: string[]
  vibeTags: string[]
  featuredInLookbook: boolean
  leiselsPick: boolean
  clientId: number | null
  clientName?: string | null
  priceCents: number | null
  tipCents: number | null
  durationMinutes: number | null
  photoIds: number[]
  detailStripId: number | null
}

export type MergedSetPayload = {
  title: string
  notes: string
  completedAt: string
  shape: string | null
  length: string | null
  technique: string | null
  tags: NailSetTag[]
  colorTags: { tag: string }[]
  vibeTags: { tag: string }[]
  featuredInLookbook: boolean
  leiselsPick: boolean
  clientId: number | null
  priceCents: number
  tipCents: number
  durationMinutes: number | null
  photoIds: number[]
  detailStripId: number | null
}

export type MergeCandidate = {
  id: number
  title: string
  notes: string
  completedAt: string
  clientId: number | null
  clientName: string | null
  priceCents: number
  tipCents: number
  photoCount: number
  photoUrl: string | null
  photoAlt: string | null
  tags?: string[]
  colorTags?: string[]
  vibeTags?: string[]
  shape?: string
  length?: string
  technique?: string
  reasons?: string[]
}

export type MergeScoreSet = {
  id?: number
  title?: string
  notes?: string
  completedAt?: string
  clientId: number | null
  clientName?: string | null
  priceCents?: number | null
  tipCents?: number | null
  photoCount?: number
  photos?: unknown[]
  photoIds?: unknown[]
  tags?: string[]
  colorTags?: string[]
  vibeTags?: string[]
  shape?: string
  length?: string
  technique?: string
}

export type MergeCandidateScore = {
  score: number
  reasons: string[]
}

export type MergeCandidateGroup = {
  title: string
  sets: MergeCandidate[]
}

export type StudioSetTriageFilter = 'all' | 'unassigned' | 'needs-photos'

export type StudioSetTriageRecord = {
  clientId: number | null
  photos: unknown[]
}

const GENERIC_VISIT_TITLES = new Set([
  'untitled',
  'nail set',
  'appointment',
  'paid visit',
  'client visit',
  'visit',
])

export function mergeableFromStudioSet(set: {
  id: number
  title: string
  notes: string
  completedAt: string
  shape: string
  length: string
  technique: string
  tags: string[]
  colorTags: string[]
  vibeTags: string[]
  featuredInLookbook: boolean
  leiselsPick: boolean
  clientId: number | null
  clientName: string | null
  priceCents: number
  tipCents: number
  durationMinutes: number | null
  photos: Array<{ id: number }>
  detailStrip: { id: number } | null
}): MergeableSet {
  return {
    id: set.id,
    title: set.title,
    notes: set.notes,
    completedAt: set.completedAt,
    shape: set.shape,
    length: set.length,
    technique: set.technique,
    tags: set.tags,
    colorTags: set.colorTags,
    vibeTags: set.vibeTags,
    featuredInLookbook: set.featuredInLookbook,
    leiselsPick: set.leiselsPick,
    clientId: set.clientId,
    clientName: set.clientName,
    priceCents: set.priceCents,
    tipCents: set.tipCents,
    durationMinutes: set.durationMinutes,
    photoIds: set.photos.map((photo) => photo.id),
    detailStripId: set.detailStrip?.id ?? null,
  }
}

export function mergeableFromNailSet(
  set: NailSet,
  extras?: { clientName?: string | null; colorTags?: string[]; vibeTags?: string[] },
): MergeableSet {
  return {
    id: set.id,
    title: set.title,
    notes: set.notes || '',
    completedAt: set.completedAt,
    shape: set.shape || '',
    length: set.length || '',
    technique: set.technique || '',
    tags: (set.tags || []).filter(isNailSetTag),
    colorTags: extras?.colorTags || [],
    vibeTags: extras?.vibeTags || [],
    featuredInLookbook: Boolean(set.featuredInLookbook),
    leiselsPick: Boolean(set.leiselsPick),
    clientId: relationId(set.client),
    clientName: extras?.clientName ?? null,
    priceCents: set.priceCents ?? 0,
    tipCents: set.tipCents ?? 0,
    durationMinutes: set.durationMinutes ?? null,
    photoIds: photoIdsOf(set),
    detailStripId: relationId(set.detailStripImage),
  }
}

export function toMergeCandidate(set: {
  id: number
  title: string
  notes: string
  completedAt: string
  clientId: number | null
  clientName: string | null
  priceCents: number
  tipCents?: number
  photos: Array<{ url: string; alt: string }>
  tags?: string[]
  colorTags?: string[]
  vibeTags?: string[]
  shape?: string
  length?: string
  technique?: string
}): MergeCandidate {
  const photo = set.photos[0]
  return {
    id: set.id,
    title: set.title,
    notes: set.notes,
    completedAt: set.completedAt,
    clientId: set.clientId,
    clientName: set.clientName,
    priceCents: set.priceCents,
    tipCents: set.tipCents || 0,
    photoCount: set.photos.length,
    photoUrl: photo?.url || null,
    photoAlt: photo?.alt || set.title,
    tags: set.tags || [],
    colorTags: set.colorTags || [],
    vibeTags: set.vibeTags || [],
    shape: set.shape || '',
    length: set.length || '',
    technique: set.technique || '',
  }
}

export function parseSourceSetId(value: unknown, targetId: number): { id?: number; error?: string } {
  const id = relationId(value)
  if (id == null) return { error: 'Choose another set to merge.' }
  if (id === targetId) return { error: 'Choose a different set to merge.' }
  return { id }
}

export function isUnassignedSet(set: { clientId: number | null }): boolean {
  return set.clientId == null
}

export function needsPhotos(set: { photos?: unknown[]; photoIds?: unknown[]; photoCount?: number }): boolean {
  if (typeof set.photoCount === 'number') return set.photoCount === 0
  if (Array.isArray(set.photos)) return set.photos.length === 0
  if (Array.isArray(set.photoIds)) return set.photoIds.length === 0
  return true
}

export function matchesStudioSetTriage(set: StudioSetTriageRecord, filter: StudioSetTriageFilter): boolean {
  if (filter === 'unassigned') return isUnassignedSet(set)
  if (filter === 'needs-photos') return needsPhotos(set)
  return true
}

export function studioSetTriageCounts(sets: StudioSetTriageRecord[]): {
  all: number
  unassigned: number
  needsPhotos: number
} {
  return {
    all: sets.length,
    unassigned: sets.filter((set) => isUnassignedSet(set)).length,
    needsPhotos: sets.filter((set) => needsPhotos(set)).length,
  }
}

export function filterStudioSets<T extends StudioSetTriageRecord>(
  sets: T[],
  filter: StudioSetTriageFilter,
): T[] {
  return sets.filter((set) => matchesStudioSetTriage(set, filter))
}

function priceOf(set: MergeableSet): number {
  return set.priceCents || 0
}

function tipOf(set: MergeableSet): number {
  return set.tipCents || 0
}

function receivedOf(set: MergeableSet): number {
  return priceOf(set) + tipOf(set)
}

function hasClientOrPayment(set: MergeableSet): boolean {
  return set.clientId != null || receivedOf(set) > 0
}

function isUnassignedPhotoSet(set: MergeableSet): boolean {
  return set.clientId == null && receivedOf(set) <= 0
}

function isGenericVisitTitle(title: string, clientName?: string | null): boolean {
  const trimmed = title.trim()
  if (!trimmed) return true
  if (clientName && trimmed.toLowerCase() === clientName.trim().toLowerCase()) return true
  if (GENERIC_VISIT_TITLES.has(trimmed.toLowerCase())) return true
  if (/\bvisit\b/i.test(trimmed)) return true
  return false
}

function hasDescriptivePhotoTitle(set: MergeableSet): boolean {
  return set.photoIds.length > 0 && Boolean(set.title.trim()) && !isGenericVisitTitle(set.title, set.clientName)
}

function pickTitle(target: MergeableSet, source: MergeableSet): string {
  const sourceTitle = source.title.trim()
  if (target.photoIds.length === 0 && source.photoIds.length > 0 && sourceTitle) {
    return sourceTitle
  }

  const targetGenericVisit = target.photoIds.length === 0 && isGenericVisitTitle(target.title, target.clientName)
  const sourceGenericVisit = source.photoIds.length === 0 && isGenericVisitTitle(source.title, source.clientName)

  if (hasDescriptivePhotoTitle(source) && targetGenericVisit && sourceTitle) return sourceTitle
  if (hasDescriptivePhotoTitle(target) && sourceGenericVisit) return target.title
  return target.title
}

function pickCompletedAt(target: MergeableSet, source: MergeableSet): string {
  if (hasClientOrPayment(target) && isUnassignedPhotoSet(source)) return target.completedAt
  if (hasClientOrPayment(source) && isUnassignedPhotoSet(target)) return source.completedAt
  return target.completedAt
}

function pickPriceCents(target: MergeableSet, source: MergeableSet): number {
  if (priceOf(target) > 0) return priceOf(target)
  if (priceOf(source) > 0) return priceOf(source)
  if (target.priceCents == null && source.priceCents == null) return 0
  return target.priceCents ?? source.priceCents ?? 0
}

function pickTipCents(target: MergeableSet, source: MergeableSet): number {
  if (tipOf(target) > 0) return tipOf(target)
  if (tipOf(source) > 0) return tipOf(source)
  if (target.tipCents == null && source.tipCents == null) return 0
  return target.tipCents ?? source.tipCents ?? 0
}

function joinNotes(targetValue: string, sourceValue: string): string {
  const target = targetValue.trim()
  const source = sourceValue.trim()
  if (target && source && target !== source) return `${target}\n${source}`
  return target || source
}

function uniquePhotoIds(target: MergeableSet, source: MergeableSet): number[] {
  const ordered = target.photoIds.length ? [...target.photoIds, ...source.photoIds] : [...source.photoIds]
  const seen = new Set<number>()
  const ids: number[] = []
  for (const id of ordered) {
    if (seen.has(id)) continue
    seen.add(id)
    ids.push(id)
  }
  return ids
}

function unionTags(target: string[], source: string[]): NailSetTag[] {
  const seen = new Set<string>()
  const tags: NailSetTag[] = []
  for (const tag of [...target, ...source]) {
    if (!isNailSetTag(tag) || seen.has(tag)) continue
    seen.add(tag)
    tags.push(tag)
  }
  return tags
}

function unionFreeformTags(target: string[], source: string[]): { tag: string }[] {
  const seen = new Set<string>()
  const tags: { tag: string }[] = []
  for (const raw of [...target, ...source]) {
    const tag = raw.trim()
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    tags.push({ tag })
  }
  return tags
}

function filled(value: string): string | null {
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

export function mergeSets(target: MergeableSet, source: MergeableSet): MergedSetPayload {
  return {
    title: pickTitle(target, source),
    notes: joinNotes(target.notes, source.notes),
    completedAt: pickCompletedAt(target, source),
    shape: filled(target.shape) || filled(source.shape),
    length: filled(target.length) || filled(source.length),
    technique: filled(target.technique) || filled(source.technique),
    tags: unionTags(target.tags, source.tags),
    colorTags: unionFreeformTags(target.colorTags, source.colorTags),
    vibeTags: unionFreeformTags(target.vibeTags, source.vibeTags),
    featuredInLookbook: Boolean(target.featuredInLookbook || source.featuredInLookbook),
    leiselsPick: Boolean(target.leiselsPick || source.leiselsPick),
    clientId: target.clientId ?? source.clientId,
    priceCents: pickPriceCents(target, source),
    tipCents: pickTipCents(target, source),
    durationMinutes: target.durationMinutes ?? source.durationMinutes,
    photoIds: uniquePhotoIds(target, source),
    detailStripId: target.detailStripId ?? source.detailStripId,
  }
}

const MERGE_STOP_WORDS = new Set([
  'visit',
  'nails',
  'nail',
  'set',
  'the',
  'and',
  'for',
  'with',
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
  '2024',
  '2025',
  '2026',
  '2027',
])

const HOLIDAY_DEC_WORDS = ['christmas', 'holiday', 'winter', 'santa', 'snow', 'candy cane', 'gingerbread']
const HALLOWEEN_WORDS = ['halloween', 'fall', 'spooky', 'pumpkin', 'ghost', 'autumn']
const VALENTINE_WORDS = ['valentines', 'valentine', 'heart', 'love']
const SPRING_WORDS = ['spring', 'floral', 'pastel', 'easter']
const SUMMER_WORDS = ['summer', 'beach', 'neon', 'tropical']
const FALL_WORDS = ['fall', 'autumn']
const WINTER_WORDS = ['winter']

const MEANINGFUL_MATCH_REASONS = new Set([
  'Same day',
  '1 day apart',
  '2 days apart',
  '3 days apart',
  'Within 2 weeks',
  'Same month',
  'Same client',
  'Name match',
  'Shared keyword',
  'Holiday / Dec match',
  'Seasonal match',
  'Same style',
])

const REASON_DISPLAY_ORDER = [
  'Same client',
  'Name match',
  'Same day',
  '1 day apart',
  '2 days apart',
  '3 days apart',
  'Holiday / Dec match',
  'Seasonal match',
  'Shared keyword',
  'Within 2 weeks',
  'Same month',
  'Same style',
]

type CalendarDate = {
  year: number
  month: number
  day: number
  utcMs: number
}

function photoCountOf(set: MergeScoreSet): number {
  if (typeof set.photoCount === 'number') return set.photoCount
  if (Array.isArray(set.photos)) return set.photos.length
  if (Array.isArray(set.photoIds)) return set.photoIds.length
  return 0
}

function hasClientOrPrice(set: MergeScoreSet): boolean {
  return set.clientId != null || (set.priceCents || 0) + (set.tipCents || 0) > 0
}

function isComplementaryPair(current: MergeScoreSet, candidate: MergeScoreSet): boolean {
  const currentPhotos = photoCountOf(current)
  const candidatePhotos = photoCountOf(candidate)
  const currentVisit = currentPhotos === 0 && hasClientOrPrice(current)
  const candidateVisit = candidatePhotos === 0 && hasClientOrPrice(candidate)
  const currentLoosePhotos = currentPhotos > 0 && current.clientId == null
  const candidateLoosePhotos = candidatePhotos > 0 && candidate.clientId == null
  return (currentVisit && candidateLoosePhotos) || (candidateVisit && currentLoosePhotos)
}

function parseCalendarDate(value?: string): CalendarDate | null {
  if (!value) return null
  const stamp = value.trim()
  const dayPart = stamp.slice(0, 10)
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayPart)
  if (!match) {
    const parsed = new Date(stamp)
    if (Number.isNaN(parsed.getTime())) return null
    return {
      year: parsed.getUTCFullYear(),
      month: parsed.getUTCMonth() + 1,
      day: parsed.getUTCDate(),
      utcMs: Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()),
    }
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  return { year, month, day, utcMs: Date.UTC(year, month - 1, day) }
}

function calendarDaysApart(left?: string, right?: string): number | null {
  const a = parseCalendarDate(left)
  const b = parseCalendarDate(right)
  if (!a || !b) return null
  return Math.round(Math.abs(a.utcMs - b.utcMs) / 86_400_000)
}

function tokenizeMergeText(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .map((token) => token.trim())
    .filter(Boolean)
}

function isDistinctiveToken(token: string): boolean {
  if (token.length < 3) return false
  if (MERGE_STOP_WORDS.has(token)) return false
  if (/^\d{4}$/.test(token)) return false
  return true
}

function keywordTokens(set: MergeScoreSet): Set<string> {
  const raw = [
    set.title || '',
    set.notes || '',
    set.clientName || '',
    ...(set.colorTags || []),
    ...(set.vibeTags || []),
  ].join(' ')
  return new Set(tokenizeMergeText(raw).filter(isDistinctiveToken))
}

function nameTokens(name?: string | null): string[] {
  if (!name) return []
  return tokenizeMergeText(name).filter((token) => token.length >= 3 && !MERGE_STOP_WORDS.has(token))
}

function textHasName(name: string | null | undefined, title?: string, notes?: string): boolean {
  const tokens = nameTokens(name)
  if (!tokens.length) return false
  const haystack = new Set(tokenizeMergeText(`${title || ''} ${notes || ''}`))
  return tokens.some((token) => haystack.has(token))
}

function seasonHaystack(set: MergeScoreSet): string {
  return [set.title || '', set.notes || '', ...(set.tags || [])].join(' ').toLowerCase()
}

function haystackHasAny(haystack: string, words: string[]): boolean {
  return words.some((word) => haystack.includes(word))
}

function isLateNovemberOrDecember(date: CalendarDate): boolean {
  return date.month === 12 || (date.month === 11 && date.day >= 20)
}

function seasonalReason(current: MergeScoreSet, candidate: MergeScoreSet): string | null {
  const currentDate = parseCalendarDate(current.completedAt)
  const candidateDate = parseCalendarDate(candidate.completedAt)
  const currentText = seasonHaystack(current)
  const candidateText = seasonHaystack(candidate)

  const holidayHit =
    (currentDate && isLateNovemberOrDecember(currentDate) && haystackHasAny(candidateText, HOLIDAY_DEC_WORDS)) ||
    (candidateDate && isLateNovemberOrDecember(candidateDate) && haystackHasAny(currentText, HOLIDAY_DEC_WORDS))
  if (holidayHit) return 'Holiday / Dec match'

  const seasonalPairs: Array<{ months: number[]; words: string[] }> = [
    { months: [10], words: HALLOWEEN_WORDS },
    { months: [2], words: VALENTINE_WORDS },
    { months: [3, 4, 5], words: SPRING_WORDS },
    { months: [6, 7, 8], words: SUMMER_WORDS },
    { months: [9, 10, 11], words: FALL_WORDS },
    { months: [12, 1, 2], words: WINTER_WORDS },
  ]

  for (const pair of seasonalPairs) {
    const currentMonthHit = Boolean(currentDate && pair.months.includes(currentDate.month) && haystackHasAny(candidateText, pair.words))
    const candidateMonthHit = Boolean(
      candidateDate && pair.months.includes(candidateDate.month) && haystackHasAny(currentText, pair.words),
    )
    if (currentMonthHit || candidateMonthHit) return 'Seasonal match'
  }

  return null
}

function styleMatchCount(current: MergeScoreSet, candidate: MergeScoreSet): number {
  const pairs: Array<[string | undefined, string | undefined]> = [
    [current.shape, candidate.shape],
    [current.length, candidate.length],
    [current.technique, candidate.technique],
  ]
  return pairs.filter(([left, right]) => {
    const a = (left || '').trim().toLowerCase()
    const b = (right || '').trim().toLowerCase()
    return Boolean(a) && a === b
  }).length
}

function pushReason(reasons: string[], reason: string) {
  if (!reasons.includes(reason)) reasons.push(reason)
}

export function scoreMergeCandidate(current: MergeScoreSet, candidate: MergeScoreSet): MergeCandidateScore {
  let score = 0
  const reasons: string[] = []

  if (isComplementaryPair(current, candidate)) {
    score += 45
  }

  const daysApart = calendarDaysApart(current.completedAt, candidate.completedAt)
  const currentDate = parseCalendarDate(current.completedAt)
  const candidateDate = parseCalendarDate(candidate.completedAt)
  if (daysApart === 0) {
    score += 50
    pushReason(reasons, 'Same day')
  } else if (daysApart != null && daysApart >= 1 && daysApart <= 3) {
    score += daysApart === 1 ? 38 : daysApart === 2 ? 34 : 30
    pushReason(reasons, `${daysApart} day${daysApart === 1 ? '' : 's'} apart`)
  } else if (daysApart != null && daysApart >= 4 && daysApart <= 14) {
    score += 18
    pushReason(reasons, 'Within 2 weeks')
  } else if (
    currentDate &&
    candidateDate &&
    currentDate.year === candidateDate.year &&
    currentDate.month === candidateDate.month
  ) {
    score += 8
    pushReason(reasons, 'Same month')
  }

  const season = seasonalReason(current, candidate)
  if (season) {
    score += 16
    pushReason(reasons, season)
  }

  if (current.clientId != null && candidate.clientId != null && current.clientId === candidate.clientId) {
    score += 40
    pushReason(reasons, 'Same client')
  }

  const named =
    textHasName(current.clientName, candidate.title, candidate.notes) ||
    textHasName(candidate.clientName, current.title, current.notes)
  if (named) {
    score += 28
    pushReason(reasons, 'Name match')
  }

  const currentKeywords = keywordTokens(current)
  const candidateKeywords = keywordTokens(candidate)
  const shared = [...currentKeywords].filter((token) => candidateKeywords.has(token))
  const nameOverlap = new Set([...nameTokens(current.clientName), ...nameTokens(candidate.clientName)])
  const extraShared = shared.filter((token) => !nameOverlap.has(token))
  if (extraShared.length > 0 || (shared.length > 0 && !named)) {
    score += 14
    pushReason(reasons, 'Shared keyword')
  }

  const styles = styleMatchCount(current, candidate)
  if (styles > 0) {
    score += styles >= 2 ? 10 : 6
    pushReason(reasons, 'Same style')
  }

  reasons.sort((left, right) => REASON_DISPLAY_ORDER.indexOf(left) - REASON_DISPLAY_ORDER.indexOf(right))
  return { score, reasons }
}

export function hasMeaningfulMergeSignal(reasons: string[]): boolean {
  return reasons.some((reason) => MEANINGFUL_MATCH_REASONS.has(reason))
}

export function mergeCandidateMatchesQuery(set: MergeCandidate, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    set.title,
    set.clientName || 'unassigned',
    formatDate(set.completedAt),
    set.completedAt.slice(0, 10),
    set.notes,
    ...(set.reasons || []),
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}

function fallbackMergeGroups(
  current: MergeScoreSet & { photoCount: number },
  visible: MergeCandidate[],
): MergeCandidateGroup[] {
  if (current.photoCount === 0) {
    const unassignedPhotos = visible.filter((set) => set.clientId == null && set.photoCount > 0)
    const other = visible.filter((set) => !(set.clientId == null && set.photoCount > 0))
    return [
      { title: 'Unassigned photo sets', sets: unassignedPhotos },
      { title: 'Other sets', sets: other },
    ]
  }

  if (current.clientId == null) {
    return [
      {
        title: 'Photo-less client visits',
        sets: visible.filter((set) => set.clientId != null && set.photoCount === 0),
      },
      {
        title: 'Other client visits',
        sets: visible.filter((set) => set.clientId != null && set.photoCount > 0),
      },
      {
        title: 'Other sets',
        sets: visible.filter((set) => set.clientId == null),
      },
    ]
  }

  return [
    {
      title: 'Other sets',
      sets: visible,
    },
  ]
}

export function groupMergeCandidates(
  current: MergeScoreSet & { id: number; photoCount: number },
  sets: MergeCandidate[],
  query = '',
): MergeCandidateGroup[] {
  const scored = sets
    .filter((set) => set.id !== current.id)
    .map((set) => {
      const ranked = scoreMergeCandidate(current, set)
      return {
        set: { ...set, reasons: ranked.reasons },
        score: ranked.score,
        reasons: ranked.reasons,
        daysApart: calendarDaysApart(current.completedAt, set.completedAt) ?? Number.POSITIVE_INFINITY,
      }
    })
    .filter((item) => mergeCandidateMatchesQuery(item.set, query))

  const suggested = scored
    .filter((item) => hasMeaningfulMergeSignal(item.reasons))
    .sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score
      if (left.daysApart !== right.daysApart) return left.daysApart - right.daysApart
      return new Date(right.set.completedAt).getTime() - new Date(left.set.completedAt).getTime()
    })
    .slice(0, 5)
    .map((item) => item.set)

  const suggestedIds = new Set(suggested.map((set) => set.id))
  const remaining = scored.filter((item) => !suggestedIds.has(item.set.id)).map((item) => item.set)
  const groups: MergeCandidateGroup[] = []
  if (suggested.length) groups.push({ title: 'Suggested matches', sets: suggested })
  groups.push(...fallbackMergeGroups(current, remaining))
  return groups
}
