import type { Access, CollectionConfig, FieldAccess, Where } from 'payload'
import { isStaff } from '../lib/access'
import { LENGTHS, NAIL_SET_TAGS, NAIL_SET_TAG_LABELS, SHAPES, TECHNIQUES } from '../lib/constants'
import { createShareToken } from '../lib/invites'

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
    beforeChange: [
      ({ data, originalDoc }) => {
        if (!data.receiptShareToken && !originalDoc?.receiptShareToken) {
          data.receiptShareToken = createShareToken()
        }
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
    {
      name: 'detailStripImage',
      type: 'upload',
      relationTo: 'media',
      required: false,
      admin: {
        description: 'Optional close-up nail strip generated from a hand photo.',
      },
    },
    {
      name: 'detailStripStatus',
      type: 'select',
      required: false,
      defaultValue: 'idle',
      options: [
        { label: 'Idle', value: 'idle' },
        { label: 'Generating', value: 'generating' },
        { label: 'Ready', value: 'ready' },
        { label: 'Failed', value: 'failed' },
      ],
      admin: {
        description: 'Automatic close-up strip generation status.',
      },
    },
    {
      name: 'detailStripManual',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'True when staff uploaded or replaced the strip by hand.',
      },
    },
    {
      name: 'detailStripSlices',
      type: 'json',
      required: false,
      admin: {
        description: 'Exact normalized tile bounds for the saved close-up strip.',
      },
    },
    {
      name: 'detailStripTiles',
      type: 'json',
      required: false,
      admin: {
        description: 'Saved crop specs for each close-up strip tile.',
      },
    },
    {
      name: 'detailStripStartedAt',
      type: 'date',
      required: false,
      admin: {
        description: 'When the current close-up strip generation run started.',
      },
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
      options: TECHNIQUES.map((value) => ({ label: value, value })),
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
      label: "Leisel's Pick",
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
