import type { CollectionConfig } from 'payload'
import { isStaff } from '../lib/access'

export const SmsMessages: CollectionConfig = {
  slug: 'sms-messages',
  labels: {
    singular: 'SMS Message',
    plural: 'SMS Messages',
  },
  admin: {
    useAsTitle: 'kind',
    defaultColumns: ['kind', 'toPhone', 'status', 'sentAt'],
    group: 'Studio',
  },
  access: {
    read: ({ req }) => isStaff(req.user),
    create: ({ req }) => isStaff(req.user),
    update: ({ req }) => isStaff(req.user),
    delete: ({ req }) => isStaff(req.user),
  },
  fields: [
    {
      name: 'client',
      type: 'relationship',
      relationTo: 'users',
    },
    { name: 'toPhone', type: 'text', required: true },
    {
      name: 'kind',
      type: 'select',
      required: true,
      options: [
        { label: 'Reminder', value: 'reminder' },
        { label: 'Receipt', value: 'receipt' },
        { label: 'Invite', value: 'invite' },
        { label: 'Login code', value: 'login' },
      ],
    },
    { name: 'body', type: 'textarea', required: true },
    {
      name: 'status',
      type: 'select',
      required: true,
      options: [
        { label: 'Sent', value: 'sent' },
        { label: 'Dry run', value: 'dry_run' },
        { label: 'Failed', value: 'failed' },
        { label: 'Skipped (opt-out)', value: 'skipped_opt_out' },
      ],
    },
    { name: 'providerSid', type: 'text' },
    { name: 'errorMessage', type: 'textarea' },
    { name: 'sentAt', type: 'date', required: true },
  ],
}
