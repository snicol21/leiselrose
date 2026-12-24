import type { CollectionConfig } from 'payload'
import { isStaff } from '../lib/access'

export const LoginCodes: CollectionConfig = {
  slug: 'login-codes',
  labels: {
    singular: 'Login Code',
    plural: 'Login Codes',
  },
  admin: {
    hidden: true,
    group: 'Studio',
  },
  access: {
    read: ({ req }) => isStaff(req.user),
    create: () => false,
    update: () => false,
    delete: ({ req }) => isStaff(req.user),
  },
  fields: [
    { name: 'phone', type: 'text', required: true, index: true },
    {
      name: 'client',
      type: 'relationship',
      relationTo: 'users',
    },
    {
      name: 'codeHash',
      type: 'text',
      required: true,
      admin: { hidden: true },
      access: { read: () => false },
    },
    { name: 'expiresAt', type: 'date', required: true },
    { name: 'attempts', type: 'number', required: true, defaultValue: 0 },
    { name: 'consumedAt', type: 'date' },
  ],
}
