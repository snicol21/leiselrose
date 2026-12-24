import type { User } from '@/payload-types'
import { STAFF_ROLES, type UserRole } from './constants'

export function isStaffRole(role: unknown): role is (typeof STAFF_ROLES)[number] {
  return role === 'admin' || role === 'co_admin'
}

export function isStaff(user: { role?: unknown } | null | undefined): boolean {
  return Boolean(user && isStaffRole(user.role))
}

export function isClient(user: { role?: unknown } | null | undefined): boolean {
  return user?.role === 'client'
}

export function roleOf(user: User | null | undefined): UserRole | null {
  if (!user?.role) return null
  if (user.role === 'admin' || user.role === 'co_admin' || user.role === 'client') {
    return user.role
  }
  return null
}
