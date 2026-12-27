import { formatDate } from './analytics'
import { getFullName } from './names'
import { mediaUrl } from './privacy'
import { clientNameOf, relationId, studioPhotosOf } from './studio-sets'
import type { Appointment, Media, NailSet, User } from '@/payload-types'
import type { Payload } from 'payload'

export type AppointmentLinkState = {
  id: number
  clientId: number
  nailSetId: number | null
  status: string
}

export type SetLinkState = {
  id: number
  clientId: number | null
  appointmentId: number | null
}

export type AppointmentSetPatchPlan = {
  error?: string
  appointmentPatches: Array<{ id: number; nailSetId: number | null }>
  setPatches: Array<{ id: number; appointmentId: number | null; clientId?: number | null }>
}

export type LinkableSetOption = {
  id: number
  title: string
  notes: string
  completedAt: string
  clientId: number | null
  clientName: string | null
  appointmentId: number | null
  linkedAppointmentLabel: string | null
  photoUrl: string | null
  photoAlt: string | null
}

export type LinkedSetSummary = {
  id: number
  title: string
  completedAt: string
  photoUrl: string | null
  photoAlt: string | null
}

export type StudioAppointmentRecord = {
  id: number
  clientId: number
  clientName: string
  scheduledFor: string
  plannedStyle: string | null
  status: Appointment['status']
  reminderSentAt: string | null
  notes: string | null
  nailSet: LinkedSetSummary | null
}

export function appointmentClientId(appointment: Pick<Appointment, 'client'>): number | null {
  return relationId(appointment.client)
}

export function appointmentClientName(appointment: Pick<Appointment, 'client'>): string {
  if (appointment.client && typeof appointment.client === 'object') {
    return getFullName(appointment.client as User) || 'Client'
  }
  return 'Client'
}

export function isHistoricalAppointment(
  appointment: { scheduledFor: string; status: string },
  now: Date = new Date(),
): boolean {
  if (appointment.status === 'completed') return true
  if (appointment.status === 'canceled') return false
  const scheduled = new Date(appointment.scheduledFor)
  return !Number.isNaN(scheduled.getTime()) && scheduled.getTime() < now.getTime()
}

export function linkedSetSummary(set: NailSet | number | null | undefined): LinkedSetSummary | null {
  if (set == null || typeof set === 'number') return null
  const photo = studioPhotosOf(set)[0]
  return {
    id: set.id,
    title: set.title,
    completedAt: set.completedAt,
    photoUrl: photo?.thumbUrl || photo?.cardUrl || photo?.url || null,
    photoAlt: photo?.alt || set.title,
  }
}

export function toStudioAppointmentRecord(appointment: Appointment): StudioAppointmentRecord | null {
  const clientId = appointmentClientId(appointment)
  if (clientId == null) return null
  const nailSet =
    appointment.nailSet && typeof appointment.nailSet === 'object'
      ? linkedSetSummary(appointment.nailSet as NailSet)
      : null
  return {
    id: appointment.id,
    clientId,
    clientName: appointmentClientName(appointment),
    scheduledFor: appointment.scheduledFor,
    plannedStyle: appointment.plannedStyle || null,
    status: appointment.status,
    reminderSentAt: appointment.reminderSentAt || null,
    notes: appointment.notes || null,
    nailSet,
  }
}

export function toLinkableSetOption(
  set: NailSet,
  appointmentLabels: Map<number, string> = new Map(),
): LinkableSetOption {
  const photo = studioPhotosOf(set)[0]
  const fallback = mediaUrl(typeof set.photos?.[0] === 'object' ? (set.photos[0] as Media) : null)
  const appointmentId = relationId(set.appointment)
  return {
    id: set.id,
    title: set.title,
    notes: set.notes || '',
    completedAt: set.completedAt,
    clientId: relationId(set.client),
    clientName: clientNameOf(set),
    appointmentId,
    linkedAppointmentLabel: appointmentId != null ? appointmentLabels.get(appointmentId) || 'Another appointment' : null,
    photoUrl: photo?.thumbUrl || photo?.cardUrl || photo?.url || fallback?.thumbUrl || fallback?.cardUrl || fallback?.url || null,
    photoAlt: photo?.alt || set.title,
  }
}

export function setMatchesQuery(set: LinkableSetOption, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    set.title,
    set.notes,
    set.clientName || 'unassigned',
    formatDate(set.completedAt),
    set.completedAt.slice(0, 10),
    set.linkedAppointmentLabel || '',
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}

export function groupLinkableSets(
  sets: LinkableSetOption[],
  appointmentClientId: number,
  query = '',
): {
  unassigned: LinkableSetOption[]
  thisClient: LinkableSetOption[]
  otherClients: LinkableSetOption[]
} {
  const visible = sets.filter((set) => setMatchesQuery(set, query))
  return {
    unassigned: visible.filter((set) => set.clientId == null),
    thisClient: visible.filter((set) => set.clientId === appointmentClientId),
    otherClients: visible.filter((set) => set.clientId != null && set.clientId !== appointmentClientId),
  }
}

function appointmentStateOf(appointment: Appointment): AppointmentLinkState | null {
  const clientId = appointmentClientId(appointment)
  if (clientId == null) return null
  return {
    id: appointment.id,
    clientId,
    nailSetId: relationId(appointment.nailSet),
    status: appointment.status,
  }
}

function setStateOf(set: NailSet): SetLinkState {
  return {
    id: set.id,
    clientId: relationId(set.client),
    appointmentId: relationId(set.appointment),
  }
}

export function planAppointmentSetLink(opts: {
  appointment: AppointmentLinkState
  nextSetId: number | null
  sets: SetLinkState[]
  appointments: AppointmentLinkState[]
}): AppointmentSetPatchPlan {
  const empty: AppointmentSetPatchPlan = { appointmentPatches: [], setPatches: [] }
  if (opts.appointment.status === 'canceled' && opts.nextSetId != null) {
    return { ...empty, error: 'Canceled appointments cannot be linked to a set.' }
  }

  if (opts.nextSetId == null) {
    if (opts.appointment.nailSetId == null) return empty
    const current = opts.sets.find((set) => set.id === opts.appointment.nailSetId)
    return {
      appointmentPatches: [{ id: opts.appointment.id, nailSetId: null }],
      setPatches: current ? [{ id: current.id, appointmentId: null }] : [],
    }
  }

  const nextSet = opts.sets.find((set) => set.id === opts.nextSetId)
  if (!nextSet) return { ...empty, error: 'Choose an existing nail set.' }

  if (opts.appointment.nailSetId === nextSet.id && nextSet.appointmentId === opts.appointment.id) {
    if (nextSet.clientId === opts.appointment.clientId) return empty
  }

  const appointmentPatches: AppointmentSetPatchPlan['appointmentPatches'] = []
  const setPatches: AppointmentSetPatchPlan['setPatches'] = []

  if (opts.appointment.nailSetId != null && opts.appointment.nailSetId !== nextSet.id) {
    setPatches.push({ id: opts.appointment.nailSetId, appointmentId: null })
  }

  const previousAppointmentId =
    nextSet.appointmentId != null && nextSet.appointmentId !== opts.appointment.id
      ? nextSet.appointmentId
      : opts.appointments.find((row) => row.nailSetId === nextSet.id && row.id !== opts.appointment.id)?.id || null

  if (previousAppointmentId != null) {
    appointmentPatches.push({ id: previousAppointmentId, nailSetId: null })
  }

  appointmentPatches.push({ id: opts.appointment.id, nailSetId: nextSet.id })
  setPatches.push({
    id: nextSet.id,
    appointmentId: opts.appointment.id,
    clientId: opts.appointment.clientId,
  })

  return { appointmentPatches, setPatches }
}

export function planSetClientUnlink(opts: {
  set: SetLinkState
  nextClientId: number | null
  appointment: AppointmentLinkState | null
}): AppointmentSetPatchPlan {
  const empty: AppointmentSetPatchPlan = { appointmentPatches: [], setPatches: [] }
  if (!opts.appointment || opts.set.appointmentId == null) return empty
  if (opts.nextClientId != null && opts.nextClientId === opts.appointment.clientId) return empty
  return {
    appointmentPatches: [{ id: opts.appointment.id, nailSetId: null }],
    setPatches: [{ id: opts.set.id, appointmentId: null }],
  }
}

async function loadAppointment(payload: Payload, id: number) {
  try {
    return (await payload.findByID({
      collection: 'appointments',
      id,
      overrideAccess: true,
      depth: 1,
    })) as Appointment
  } catch {
    return null
  }
}

async function loadSet(payload: Payload, id: number) {
  try {
    return (await payload.findByID({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 0,
    })) as NailSet
  } catch {
    return null
  }
}

export async function applyAppointmentSetLink(
  payload: Payload,
  appointmentId: number,
  nextSetId: number | null,
): Promise<{ error?: string; status?: number; appointment?: Appointment; previousClientId?: number | null }> {
  const appointment = await loadAppointment(payload, appointmentId)
  if (!appointment) return { error: 'Appointment not found.', status: 404 }

  const appointmentState = appointmentStateOf(appointment)
  if (!appointmentState) return { error: 'Appointment client is missing.', status: 400 }

  const relatedSetIds = new Set<number>()
  if (appointmentState.nailSetId != null) relatedSetIds.add(appointmentState.nailSetId)
  if (nextSetId != null) relatedSetIds.add(nextSetId)

  const sets: SetLinkState[] = []
  for (const setId of relatedSetIds) {
    const set = await loadSet(payload, setId)
    if (set) sets.push(setStateOf(set))
  }

  if (nextSetId != null && !sets.some((set) => set.id === nextSetId)) {
    return { error: 'Choose an existing nail set.', status: 400 }
  }

  const linkedAppointments = await payload.find({
    collection: 'appointments',
    overrideAccess: true,
    depth: 0,
    limit: 20,
    where:
      nextSetId != null
        ? {
            or: [{ nailSet: { equals: nextSetId } }, { id: { equals: appointmentId } }],
          }
        : { id: { equals: appointmentId } },
  })

  const plan = planAppointmentSetLink({
    appointment: appointmentState,
    nextSetId,
    sets,
    appointments: linkedAppointments.docs
      .map((doc) => appointmentStateOf(doc as Appointment))
      .filter((row): row is AppointmentLinkState => row != null),
  })
  if (plan.error) return { error: plan.error, status: 400 }

  const previousSet =
    appointmentState.nailSetId != null ? sets.find((set) => set.id === appointmentState.nailSetId) : null

  const appointmentUnlinks = plan.appointmentPatches.filter((patch) => patch.nailSetId == null)
  const appointmentLinks = plan.appointmentPatches.filter((patch) => patch.nailSetId != null)
  const setUnlinks = plan.setPatches.filter((patch) => patch.appointmentId == null)
  const setLinks = plan.setPatches.filter((patch) => patch.appointmentId != null)

  for (const patch of appointmentUnlinks) {
    await payload.update({
      collection: 'appointments',
      id: patch.id,
      overrideAccess: true,
      data: { nailSet: null },
    })
  }

  for (const patch of setUnlinks) {
    await payload.update({
      collection: 'nail-sets',
      id: patch.id,
      overrideAccess: true,
      data: { appointment: null },
    })
  }

  for (const patch of setLinks) {
    await payload.update({
      collection: 'nail-sets',
      id: patch.id,
      overrideAccess: true,
      data: {
        appointment: patch.appointmentId,
        ...(patch.clientId !== undefined ? { client: patch.clientId } : {}),
      },
    })
  }

  for (const patch of appointmentLinks) {
    await payload.update({
      collection: 'appointments',
      id: patch.id,
      overrideAccess: true,
      data: { nailSet: patch.nailSetId },
    })
  }

  const updated = await loadAppointment(payload, appointmentId)
  return {
    appointment: updated || appointment,
    previousClientId: previousSet?.clientId ?? null,
  }
}

export async function unlinkSetAppointmentIfClientChanged(
  payload: Payload,
  setId: number,
  nextClientId: number | null,
): Promise<void> {
  const set = await loadSet(payload, setId)
  if (!set) return
  const appointmentId = relationId(set.appointment)
  if (appointmentId == null) return
  const appointment = await loadAppointment(payload, appointmentId)
  const appointmentState = appointment ? appointmentStateOf(appointment) : null
  const plan = planSetClientUnlink({
    set: setStateOf(set),
    nextClientId,
    appointment: appointmentState,
  })
  for (const patch of plan.setPatches) {
    await payload.update({
      collection: 'nail-sets',
      id: patch.id,
      overrideAccess: true,
      data: { appointment: patch.appointmentId },
    })
  }
  for (const patch of plan.appointmentPatches) {
    await payload.update({
      collection: 'appointments',
      id: patch.id,
      overrideAccess: true,
      data: { nailSet: patch.nailSetId },
    })
  }
}

export async function clearAppointmentLinksForSet(payload: Payload, setId: number): Promise<void> {
  const linked = await payload.find({
    collection: 'appointments',
    overrideAccess: true,
    depth: 0,
    limit: 20,
    where: { nailSet: { equals: setId } },
  })
  for (const appointment of linked.docs) {
    await payload.update({
      collection: 'appointments',
      id: appointment.id,
      overrideAccess: true,
      data: { nailSet: null },
    })
  }
}
