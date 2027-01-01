import type { CollectionConfig } from 'payload'
import { staffOnlyAccess } from '../lib/staff-access'
import { REFERRAL_NOTE_MAX_LENGTH } from '../lib/constants'
import { normalizePhoneToE164 } from '../lib/phone'

export const Referrals: CollectionConfig = {
  slug: 'referrals',
  labels: {
    singular: 'Referral',
    plural: 'Referrals',
  },
  admin: {
    useAsTitle: 'firstName',
    defaultColumns: ['firstName', 'lastName', 'phone', 'status', 'referrer', 'createdAt'],
    group: 'Studio',
  },
  access: {
    read: staffOnlyAccess,
    create: () => false,
    update: staffOnlyAccess,
    delete: staffOnlyAccess,
  },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (!data) return data
        if (data.phone) {
          const normalized = normalizePhoneToE164(String(data.phone))
          if (!normalized) {
            throw new Error('Enter a valid phone number.')
          }
          data.phone = normalized
        }
        if (typeof data.firstName === 'string') data.firstName = data.firstName.trim()
        if (typeof data.lastName === 'string') data.lastName = data.lastName.trim() || null
        if (typeof data.note === 'string') {
          const note = data.note.trim()
          if (note.length > REFERRAL_NOTE_MAX_LENGTH) {
            throw new Error('Keep the note under 240 characters.')
          }
          data.note = note || null
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'referrer',
      type: 'relationship',
      relationTo: 'users',
      required: true,
    },
    {
      name: 'firstName',
      type: 'text',
      required: true,
      label: 'First name',
    },
    {
      name: 'lastName',
      type: 'text',
      label: 'Last name',
    },
    {
      name: 'phone',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'note',
      type: 'textarea',
      maxLength: REFERRAL_NOTE_MAX_LENGTH,
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Approved', value: 'approved' },
        { label: 'Declined', value: 'declined' },
      ],
    },
    {
      name: 'createdClient',
      type: 'relationship',
      relationTo: 'users',
    },
    {
      name: 'reviewedBy',
      type: 'relationship',
      relationTo: 'users',
    },
    {
      name: 'reviewedAt',
      type: 'date',
    },
  ],
}
