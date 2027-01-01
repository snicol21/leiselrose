import type { CollectionConfig } from 'payload'
import { staffOnlyAccess } from '../lib/staff-access'

export const NailSetReactions: CollectionConfig = {
  slug: 'nail-set-reactions',
  labels: {
    singular: 'Nail Set Reaction',
    plural: 'Nail Set Reactions',
  },
  admin: {
    useAsTitle: 'id',
    defaultColumns: ['set', 'user', 'visitorId', 'createdAt'],
    group: 'Studio',
    hidden: true,
  },
  access: {
    read: staffOnlyAccess,
    create: () => false,
    update: () => false,
    delete: staffOnlyAccess,
  },
  fields: [
    {
      name: 'set',
      type: 'relationship',
      relationTo: 'nail-sets',
      required: true,
      index: true,
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: false,
      index: true,
    },
    {
      name: 'visitorId',
      type: 'text',
      required: false,
      index: true,
    },
  ],
}
