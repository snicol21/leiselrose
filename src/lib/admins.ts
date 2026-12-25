import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import { isStaff } from './access'
import { normalizeEmail } from './email'
import { isPlaceholderEmail, normalizePhoneToE164, placeholderEmailForPhone, visibleEmail } from './phone'
import { randomBytes } from 'node:crypto'

export async function countStaff(payload: Payload): Promise<number> {
  const result = await payload.count({
    collection: 'users',
    overrideAccess: true,
    where: { role: { in: ['admin', 'co_admin'] } },
  })
  return result.totalDocs
}

export async function createStudioAdmin(
  payload: Payload,
  input: {
    displayName: string
    phone: string
    email?: string | null
    password?: string | null
    alsoClient?: boolean | null
  },
): Promise<User> {
  const displayName = input.displayName.trim()
  const phone = input.phone ? normalizePhoneToE164(input.phone) : null
  const emailInput = normalizeEmail(input.email)
  if (!displayName || (!phone && !emailInput)) {
    throw new Error('Name and a phone number or email address are required.')
  }
  if (input.phone && !phone) {
    throw new Error('Enter a valid phone number.')
  }

  if (phone) {
    const duplicate = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 1,
      where: { phone: { equals: phone } },
    })
    if (duplicate.totalDocs > 0) {
      throw new Error('That phone number is already on file.')
    }
  }

  const email = emailInput || placeholderEmailForPhone(phone!)
  return payload.create({
    collection: 'users',
    overrideAccess: true,
    context: { seed: true },
    data: {
      displayName,
      phone: phone || undefined,
      email,
      password: input.password?.trim() || randomBytes(18).toString('base64url'),
      role: 'admin',
      smsOptIn: Boolean(phone),
      alsoClient: input.alsoClient === true,
    },
  })
}

export async function updateStudioAdminAlsoClient(
  payload: Payload,
  targetId: number,
  alsoClient: boolean,
): Promise<User> {
  const target = await payload.findByID({
    collection: 'users',
    id: targetId,
    overrideAccess: true,
  })
  if (!isStaff(target)) {
    throw new Error('Include as client can only be set for studio admins.')
  }
  return payload.update({
    collection: 'users',
    id: target.id,
    overrideAccess: true,
    context: { seed: true },
    data: { alsoClient },
  })
}

export async function changeStudioRole(
  payload: Payload,
  actor: User,
  targetId: number,
  nextRole: 'admin' | 'client',
): Promise<User> {
  const target = await payload.findByID({
    collection: 'users',
    id: targetId,
    overrideAccess: true,
  })

  if (nextRole === 'client') {
    if (target.id === actor.id) {
      throw new Error('You cannot demote yourself.')
    }
    if (isStaff(target) && (await countStaff(payload)) <= 1) {
      throw new Error('The last remaining admin cannot be demoted.')
    }
  }

  if (nextRole === 'admin' && !target.phone && !visibleEmail(target.email) && !isPlaceholderEmail(target.email)) {
    throw new Error('Add a phone number or email address before promoting this user to admin.')
  }
  if (nextRole === 'admin' && !target.phone && isPlaceholderEmail(target.email)) {
    throw new Error('Add a phone number or email address before promoting this user to admin.')
  }

  return payload.update({
    collection: 'users',
    id: target.id,
    overrideAccess: true,
    context: { seed: true },
    data: { role: nextRole },
  })
}
