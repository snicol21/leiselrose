import type { CollectionConfig } from 'payload'
import { isStaff } from '../lib/access'
import { staffOnlyAccess } from '../lib/staff-access'

export const Appointments: CollectionConfig = {
  slug: 'appointments',
  labels: {
    singular: 'Appointment',
    plural: 'Appointments',
  },
  admin: {
    useAsTitle: 'plannedStyle',
    defaultColumns: ['client', 'scheduledFor', 'status', 'reminderSentAt'],
    group: 'Studio',
  },
  access: {
    read: ({ req }) => {
      if (isStaff(req.user)) return true
      if (req.user?.role === 'client') return { client: { equals: req.user.id } }
      return false
    },
    create: staffOnlyAccess,
    update: staffOnlyAccess,
    delete: staffOnlyAccess,
  },
  fields: [
    {
      name: 'client',
      type: 'relationship',
      relationTo: 'users',
      required: true,
    },
    { name: 'scheduledFor', type: 'date', required: true },
    { name: 'plannedStyle', type: 'text' },
    { name: 'estimatedMinutes', type: 'number', min: 1 },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'scheduled',
      options: [
        { label: 'Scheduled', value: 'scheduled' },
        { label: 'Completed', value: 'completed' },
        { label: 'Canceled', value: 'canceled' },
      ],
    },
    { name: 'reminderSentAt', type: 'date', admin: { readOnly: true } },
    { name: 'notes', type: 'textarea' },
    {
      name: 'nailSet',
      type: 'relationship',
      relationTo: 'nail-sets',
      required: false,
      admin: {
        description: 'Finished nail set linked to this appointment.',
      },
    },
  ],
}
