import type { CollectionConfig } from 'payload'
import { staffOnlyAccess } from '../lib/staff-access'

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
    read: staffOnlyAccess,
    create: staffOnlyAccess,
    update: staffOnlyAccess,
    delete: staffOnlyAccess,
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
        { label: 'Referral', value: 'referral' },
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
    { name: 'automatic', type: 'checkbox', defaultValue: false },
    { name: 'sentAt', type: 'date', required: true },
  ],
}
