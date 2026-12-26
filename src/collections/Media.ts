import type { CollectionConfig } from 'payload'
import { isStaff } from '../lib/access'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: {
    singular: 'Photo',
    plural: 'Media',
  },
  admin: {
    group: 'Studio',
  },
  access: {
    read: () => true,
    create: ({ req }) => isStaff(req.user),
    update: ({ req }) => isStaff(req.user),
    delete: ({ req }) => isStaff(req.user),
  },
  upload: {
    staticDir: 'media',
    mimeTypes: ['image/*', 'video/mp4', 'video/quicktime', 'video/webm'],
    imageSizes: [
      { name: 'card', width: 900, height: 1200, position: 'centre' },
      { name: 'thumb', width: 480, height: 640, position: 'centre' },
    ],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      defaultValue: 'Finished nail set by Leisel Rose',
    },
    {
      name: 'focalZoom',
      type: 'number',
      min: 1,
      max: 1.8,
      defaultValue: 1,
      admin: {
        description: 'Crop zoom for Lookbook cards. 1 keeps the original framing.',
      },
    },
  ],
}
