import { STAFF_ROLES } from './constants'

function isStaffRole(role: unknown): role is (typeof STAFF_ROLES)[number] {
  return role === 'admin' || role === 'co_admin'
}

export function isStaff(user: { role?: unknown } | null | undefined): boolean {
  return Boolean(user && isStaffRole(user.role))
}
