import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { INVITE_TTL_MS } from './constants'

export function createInviteToken(): string {
  return randomBytes(32).toString('base64url')
}

export function hashInviteToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function inviteExpiryDate(from: Date = new Date()): Date {
  return new Date(from.getTime() + INVITE_TTL_MS)
}

export function inviteTokensMatch(token: string, hash: string | null | undefined): boolean {
  if (!token || !hash) return false
  const incoming = Buffer.from(hashInviteToken(token), 'hex')
  const stored = Buffer.from(hash, 'hex')
  if (incoming.length !== stored.length) return false
  return timingSafeEqual(incoming, stored)
}

export function isInviteExpired(expiresAt: string | Date | null | undefined, now: Date = new Date()): boolean {
  if (!expiresAt) return true
  const expiry = typeof expiresAt === 'string' ? new Date(expiresAt) : expiresAt
  return Number.isNaN(expiry.getTime()) || expiry.getTime() <= now.getTime()
}

export function createShareToken(): string {
  return randomBytes(24).toString('base64url')
}

export function appUrl(path = ''): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '')
  if (!path) return base
  return `${base}${path.startsWith('/') ? path : `/${path}`}`
}
