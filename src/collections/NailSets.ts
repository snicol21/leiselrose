import type { Access, CollectionConfig, FieldAccess, Where } from 'payload'
import { isStaff } from '../lib/access'
import { LENGTHS, NAIL_SET_TAGS, NAIL_SET_TAG_LABELS, SHAPES, TECHNIQUES, nailTechniqueLabel } from '../lib/constants'
import { normalizeNailSetWriteData } from '../lib/normalize-set-text'
import { nextReceiptShareToken } from '../lib/receipt-share'
import { relationId } from '../lib/studio-sets'

const staffOrOwnerRead: FieldAccess = ({ req, doc }) => {
  if (isStaff(req.user)) return true
  if (req.user?.role === 'client') {
    const clientId = typeof doc?.client === 'object' ? doc.client?.id : doc?.client
    return Boolean(clientId) && clientId === req.user.id
  }
  return false
}

const readNailSets: Access = ({ req }): boolean | Where => {
  if (isStaff(req.user)) return true
  if (req.user?.role === 'client' && req.user.id) {
    return { client: { equals: req.user.id } }
  }
  return { featuredInLookbook: { equals: true } }
}

export const NailSets: CollectionConfig = {
  slug: 'nail-sets',
  labels: {
    singular: 'Nail Set',
    plural: 'Nail Sets',
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'client', 'technique', 'completedAt', 'featuredInLookbook'],
    group: 'Studio',
  },
  access: {
    read: readNailSets,
    create: ({ req }) => isStaff(req.user),
    update: ({ req }) => isStaff(req.user),
    delete: ({ req }) => isStaff(req.user),
  },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data) normalizeNailSetWriteData(data as Record<string, unknown>)
        return data
      },
    ],
    beforeChange: [
      ({ data, originalDoc }) => {
        data.receiptShareToken = nextReceiptShareToken({
          incomingToken: data.receiptShareToken,
          existingToken: originalDoc?.receiptShareToken,
          previousClientId: relationId(originalDoc?.client),
          nextClient: data.client,
          clientChanged: Boolean(originalDoc) && Object.prototype.hasOwnProperty.call(data, 'client'),
        })
        return data
      },
    ],
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'client',
      type: 'relationship',
      relationTo: 'users',
      required: false,
      access: { read: staffOrOwnerRead },
      admin: {
        description: 'Optional. Leave blank for Lookbook portfolio sets, then tag a client later.',
      },
    },
    {
      name: 'appointment',
      type: 'relationship',
      relationTo: 'appointments',
      required: false,
      admin: {
        description: 'Optional appointment this finished set belongs to.',
      },
    },
    {
      name: 'photos',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
      required: false,
    },
    { name: 'completedAt', type: 'date', required: true },
    {
      name: 'priceCents',
      type: 'number',
      required: false,
      min: 0,
      defaultValue: 0,
      access: { read: staffOrOwnerRead },
    },
    {
      name: 'tipCents',
      type: 'number',
      required: false,
      min: 0,
      defaultValue: 0,
      access: { read: ({ req }) => isStaff(req.user) },
    },
    {
      name: 'shape',
      type: 'select',
      required: false,
      options: SHAPES.map((value) => ({ label: value, value })),
    },
    {
      name: 'length',
      type: 'select',
      required: false,
      options: LENGTHS.map((value) => ({ label: value, value })),
    },
    {
      name: 'technique',
      type: 'select',
      required: false,
      options: TECHNIQUES.map((value) => ({ label: nailTechniqueLabel(value), value })),
    },
    {
      name: 'tags',
      type: 'select',
      hasMany: true,
      required: false,
      options: NAIL_SET_TAGS.map((value) => ({ label: NAIL_SET_TAG_LABELS[value], value })),
      admin: {
        description: 'Studio tags for seasons, holidays, and signature styles.',
      },
    },
    {
      name: 'colorTags',
      type: 'array',
      fields: [{ name: 'tag', type: 'text', required: true }],
    },
    {
      name: 'vibeTags',
      type: 'array',
      fields: [{ name: 'tag', type: 'text', required: true }],
    },
    {
      name: 'featuredInLookbook',
      type: 'checkbox',
      defaultValue: false,
      label: 'Feature in Lookbook',
    },
    {
      name: 'leiselsPick',
      type: 'checkbox',
      defaultValue: false,
      label: "Leisel's pick",
    },
    {
      name: 'notes',
      type: 'textarea',
      label: "Leisel's notes",
      access: { read: ({ req }) => isStaff(req.user) },
      admin: {
        description: 'Private studio notes. Hidden from clients, receipts, and the Lookbook.',
      },
    },
    {
      name: 'receiptShareToken',
      type: 'text',
      unique: true,
      index: true,
      admin: { readOnly: true },
      access: {
        read: ({ req }) => isStaff(req.user) || req.user?.role === 'client',
      },
    },
  ],
}
