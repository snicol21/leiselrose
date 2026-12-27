import type { Access, FieldAccess } from 'payload'
import { STAFF_ROLES } from './constants'

function isStaffRole(role: unknown): role is (typeof STAFF_ROLES)[number] {
  return role === 'admin' || role === 'co_admin'
}

export function isStaff(user: { role?: unknown } | null | undefined): boolean {
  return Boolean(user && isStaffRole(user.role))
}

export const staffOnlyAccess: Access = ({ req }) => isStaff(req.user)

export const staffOnlyFieldAccess: FieldAccess = ({ req }) => isStaff(req.user)
