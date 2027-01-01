import { AuthenticationError, type CollectionConfig } from 'payload'
import { isStaff } from '../lib/access'
import { staffOnlyFieldAccess } from '../lib/staff-access'
import { canClientSignIn } from '../lib/invite-status'
import { syncUserNameFields } from '../lib/names'
import { normalizePhoneToE164, placeholderEmailForPhone } from '../lib/phone'
import { isReferralCode, uniqueReferralCode } from '../lib/referral-code'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: 'User',
    plural: 'Users',
  },
  admin: {
    useAsTitle: 'displayName',
    defaultColumns: ['firstName', 'lastName', 'displayName', 'phone', 'role', 'smsOptIn'],
    group: 'Studio',
  },
  auth: {
    tokenExpiration: 60 * 60 * 24 * 90,
    maxLoginAttempts: 8,
    lockTime: 10 * 60 * 1000,
  },
  access: {
    admin: ({ req }) => isStaff(req.user),
    create: async ({ req }) => {
      if (isStaff(req.user)) return true
      const existing = await req.payload.count({ collection: 'users', overrideAccess: true })
      return existing.totalDocs === 0
    },
    read: ({ req }) => {
      if (isStaff(req.user)) return true
      if (req.user) return { id: { equals: req.user.id } }
      return false
    },
    update: ({ req }) => {
      if (isStaff(req.user)) return true
      if (req.user) return { id: { equals: req.user.id } }
      return false
    },
    delete: ({ req }) => isStaff(req.user),
  },
  hooks: {
    beforeLogin: [
      ({ req, user }) => {
        if (!canClientSignIn(user)) {
          throw new AuthenticationError(req.t)
        }
        return user
      },
    ],
    beforeValidate: [
      async ({ data, operation, req, originalDoc }) => {
        syncUserNameFields(data as Record<string, unknown> | undefined, originalDoc)
        if (data) {
          const incomingCode = typeof data.referralCode === 'string' ? data.referralCode.trim().toLowerCase() : ''
          const existingCode =
            originalDoc && typeof originalDoc.referralCode === 'string'
              ? originalDoc.referralCode.trim().toLowerCase()
              : ''
          if (incomingCode) {
            data.referralCode = incomingCode
          } else if (!existingCode) {
            data.referralCode = await uniqueReferralCode(req.payload)
          }
          if (data.referralCode && !isReferralCode(data.referralCode)) {
            throw new Error('Referral codes must be 8 letters or numbers.')
          }
        }
        if (operation === 'create') {
          const existing = await req.payload.count({ collection: 'users', overrideAccess: true })
          if (existing.totalDocs === 0) {
            return { ...data, role: 'admin' }
          }
          const seeding = Boolean(req.context && (req.context as { seed?: boolean }).seed)
          if (!seeding && !isStaff(req.user) && data?.role && data.role !== 'client') {
            throw new Error('Only studio admins can assign staff roles.')
          }
        }
        if (data?.phone) {
          const normalized = normalizePhoneToE164(String(data.phone))
          if (!normalized) {
            throw new Error('Enter a valid phone number.')
          }
          data.phone = normalized
        }
        const email = String(data?.email || '')
          .trim()
          .toLowerCase()
        if (data && email) data.email = email
        const hasPhone = Boolean(data?.phone)
        const hasRealEmail = Boolean(email)
        if (operation === 'create' && !hasPhone && !hasRealEmail) {
          throw new Error('A phone number or email address is required.')
        }
        if (operation === 'create' && !hasRealEmail && data?.phone) {
          data.email = placeholderEmailForPhone(String(data.phone))
        }
        if (operation === 'update' && data && 'phone' in data && !data.phone) {
          data.phone = null
        }
        return data
      },
    ],
    beforeChange: [
      ({ data, req, operation, originalDoc }) => {
        const seeding = Boolean(req.context && (req.context as { seed?: boolean }).seed)
        if (!seeding && req.user && !isStaff(req.user) && operation === 'update') {
          const next = { ...data }
          if ('role' in next) delete next.role
          if ('inviteTokenHash' in next) delete next.inviteTokenHash
          if ('inviteExpiresAt' in next) delete next.inviteExpiresAt
          if ('smsOptIn' in next) delete next.smsOptIn
          if ('smsOptedOutAt' in next) delete next.smsOptedOutAt
          if ('accountEnabled' in next) delete next.accountEnabled
          if ('welcomeSentAt' in next) delete next.welcomeSentAt
          if ('firstSignedInAt' in next) delete next.firstSignedInAt
          if ('lastLoginAt' in next) delete next.lastLoginAt
          if ('lastActivitySeenAt' in next) delete next.lastActivitySeenAt
          if ('seenActivityIds' in next) delete next.seenActivityIds
          if ('alsoClient' in next) delete next.alsoClient
          if ('referralCode' in next) delete next.referralCode
          if ('referredBy' in next) delete next.referredBy
          if ('homeScreenTipDismissedAt' in next) delete next.homeScreenTipDismissedAt
          syncUserNameFields(next as Record<string, unknown>, originalDoc)
          return next
        }
        syncUserNameFields(data as Record<string, unknown> | undefined, originalDoc)
        if (data && (data.role === 'admin' || data.role === 'co_admin')) {
          data.accountEnabled = true
        }
        if (
          data &&
          originalDoc &&
          data.accountEnabled === false &&
          originalDoc.accountEnabled !== false
        ) {
          data.sessions = []
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'firstName',
      type: 'text',
      label: 'First name',
    },
    {
      name: 'lastName',
      type: 'text',
      label: 'Last name',
    },
    {
      name: 'displayName',
      type: 'text',
      required: true,
      admin: {
        readOnly: true,
        description: 'Full name, kept in sync with first name and last name.',
      },
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'client',
      options: [
        { label: 'Admin (Leisel)', value: 'admin' },
        { label: 'Co-admin (Spencer)', value: 'co_admin' },
        { label: 'Client', value: 'client' },
      ],
    },
    {
      name: 'phone',
      type: 'text',
      unique: true,
      index: true,
      access: {
        read: ({ req }) => isStaff(req.user) || Boolean(req.user),
      },
    },
    {
      name: 'smsOptIn',
      type: 'checkbox',
      defaultValue: false,
      label: 'SMS opt-in',
    },
    {
      name: 'alsoClient',
      type: 'checkbox',
      defaultValue: false,
      label: 'Include as client',
      admin: {
        description: 'Shows this admin in client pickers so sets and appointments can be linked to them.',
      },
    },
    {
      name: 'smsOptedOutAt',
      type: 'date',
      admin: { readOnly: true },
    },
    {
      name: 'inviteTokenHash',
      type: 'text',
      admin: { hidden: true },
      access: {
        read: () => false,
        update: ({ req }) => isStaff(req.user),
      },
    },
    {
      name: 'inviteExpiresAt',
      type: 'date',
      access: {
        read: ({ req }) => isStaff(req.user),
      },
    },
    {
      name: 'inviteAcceptedAt',
      type: 'date',
      access: {
        read: ({ req }) => isStaff(req.user),
      },
    },
    {
      name: 'accountEnabled',
      type: 'checkbox',
      defaultValue: false,
      label: 'Account enabled',
      access: {
        read: ({ req }) => isStaff(req.user) || Boolean(req.user),
        update: ({ req }) => isStaff(req.user),
      },
    },
    {
      name: 'welcomeSentAt',
      type: 'date',
      admin: { readOnly: true },
      access: {
        read: staffOnlyFieldAccess,
        update: staffOnlyFieldAccess,
      },
    },
    {
      name: 'firstSignedInAt',
      type: 'date',
      admin: { readOnly: true },
      access: {
        read: staffOnlyFieldAccess,
        update: staffOnlyFieldAccess,
      },
    },
    {
      name: 'lastLoginAt',
      type: 'date',
      admin: { readOnly: true },
      access: {
        read: staffOnlyFieldAccess,
        update: staffOnlyFieldAccess,
      },
    },
    {
      name: 'lastActivitySeenAt',
      type: 'date',
      admin: { readOnly: true },
      access: {
        read: staffOnlyFieldAccess,
        update: staffOnlyFieldAccess,
      },
    },
    {
      name: 'seenActivityIds',
      type: 'json',
      admin: { readOnly: true, hidden: true },
      access: {
        read: staffOnlyFieldAccess,
        update: staffOnlyFieldAccess,
      },
    },
    {
      name: 'referralCode',
      type: 'text',
      unique: true,
      index: true,
      label: 'Referral code',
      admin: {
        readOnly: true,
        description: 'Personal invite link code for this client.',
      },
      access: {
        update: staffOnlyFieldAccess,
      },
    },
    {
      name: 'referredBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Referred by',
      access: {
        read: staffOnlyFieldAccess,
        update: staffOnlyFieldAccess,
      },
    },
    {
      name: 'homeScreenTipDismissedAt',
      type: 'date',
      admin: { readOnly: true, hidden: true },
      access: {
        read: ({ req }) => Boolean(req.user),
        update: () => false,
      },
    },
  ],
}
