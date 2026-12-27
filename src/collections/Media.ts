import type { CollectionConfig } from 'payload'
import { staffOnlyAccess } from '../lib/access'

const SAFE_MEDIA_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'video/mp4',
  'video/quicktime',
  'video/webm',
]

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
    read: staffOnlyAccess,
    create: staffOnlyAccess,
    update: staffOnlyAccess,
    delete: staffOnlyAccess,
  },
  upload: {
    staticDir: 'media',
    mimeTypes: SAFE_MEDIA_MIME_TYPES,
    imageSizes: [
      { name: 'card', width: 900, height: 1200, position: 'centre' },
      { name: 'thumb', width: 480, height: 640, position: 'centre' },
    ],
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Accept-Ranges', 'bytes')
      headers.set('Vary', 'Range')
      return headers
    },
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
