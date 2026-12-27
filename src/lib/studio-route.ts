import type { Payload, Where } from 'payload'
import type { NailSet } from '@/payload-types'
import { jsonError, parsePositiveId, requireStaffPayload, requireStaffRequest } from './http'
import { getPayloadClient } from './payload'
import { loadStudioUserById } from './studio-clients'
import { toStudioSetRecord } from './studio-sets'

async function loadStudioNailSet(id: string | number) {
  const payload = await getPayloadClient()
  try {
    const set = await payload.findByID({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
    })
    return { payload, set: set as NailSet }
  } catch {
    return { payload, set: null }
  }
}

export function studioSetResponse(set: NailSet) {
  return { set: toStudioSetRecord(set) }
}

export async function requireStaffNailSet(id: string) {
  const auth = await requireStaffRequest()
  if (auth.error) return { error: auth.error, payload: null, set: null }
  const loaded = await loadStudioNailSet(id)
  if (!loaded.set) return { error: jsonError('Set not found.', 404), payload: loaded.payload, set: null }
  return { error: null, payload: loaded.payload, set: loaded.set }
}

async function requireStaffAppointment(id: string) {
  const staff = await requireStaffPayload()
  if (staff.error) return { error: staff.error, payload: null, appointmentId: null }
  const appointmentId = parsePositiveId(id)
  if (appointmentId == null) {
    return { error: jsonError('Appointment not found.', 404), payload: staff.payload, appointmentId: null }
  }
  return { error: null, payload: staff.payload, appointmentId }
}

async function requireStaffAppointmentRequest(params: Promise<{ id: string }>) {
  const { id } = await params
  return requireStaffAppointment(id)
}

export async function readAppointmentPatch(request: Request, params: Promise<{ id: string }>) {
  const staff = await requireStaffAppointmentRequest(params)
  if (staff.error) return { error: staff.error, payload: null, appointmentId: null, body: null }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  return { error: null, payload: staff.payload, appointmentId: staff.appointmentId, body }
}

async function requireStaffClient(payload: Payload, id: string) {
  const client = await loadStudioUserById(payload, id)
  if (!client || client.role !== 'client') return null
  return client
}

export async function requireStaffClientRequest(params: Promise<{ id: string }>) {
  const staff = await requireStaffPayload()
  if (staff.error) return { error: staff.error, payload: null, client: null }
  const { id } = await params
  const client = await requireStaffClient(staff.payload, id)
  if (!client) return { error: jsonError('Client not found.', 404), payload: staff.payload, client: null }
  return { error: null, payload: staff.payload, client }
}

export async function requireStaffReferralRequest(params: Promise<{ id: string }>) {
  const staff = await requireStaffPayload()
  if (staff.error || !staff.user || !staff.payload) {
    return {
      error: staff.error || jsonError('Studio access required.', 401),
      payload: null,
      user: null,
      referralId: null,
    }
  }
  const { id } = await params
  const referralId = parsePositiveId(id)
  if (referralId == null) {
    return { error: jsonError('Referral not found.', 404), payload: staff.payload, user: staff.user, referralId: null }
  }
  return { error: null, payload: staff.payload, user: staff.user, referralId }
}

export async function listStudioUsers(payload: Payload, where: Where) {
  return payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 200,
    sort: 'displayName',
    where,
  })
}
