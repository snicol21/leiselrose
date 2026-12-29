import type { CollectionConfig } from 'payload'
import { staffOnlyAccess } from '../lib/access'
import {
  MEDIA_FILE_REPLACED_CONTEXT_KEY,
  clearedMediaDerivativeFields,
  ensureMediaDerivatives,
  mediaFileWasReplaced,
  shouldSkipMediaDerivativeHooks,
} from '../lib/media-derivatives'
import type { Media as MediaDoc } from '../payload-types'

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
    // Rendition clips and the posters generated from them are stored as their own
    // media rows, but they belong to the original clip. Keep them out of the
    // Media library list and upload pickers.
    baseFilter: () => ({
      and: [
        { filename: { not_like: '-rendition.mp4' } },
        { filename: { not_like: '-rendition-poster' } },
      ],
    }),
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
    {
      name: 'blurDataURL',
      type: 'textarea',
      admin: {
        readOnly: true,
        description: 'Tiny blurred preview shown while the photo or clip loads.',
      },
    },
    {
      name: 'dominantColor',
      type: 'text',
      admin: {
        readOnly: true,
        description: 'Fallback fill color sampled from the photo or clip poster.',
      },
    },
    {
      name: 'renditionUrl',
      type: 'text',
      admin: {
        readOnly: true,
        description: 'Phone-sized clip used for inline Lookbook and card playback.',
      },
    },
    {
      name: 'renditionFilename',
      type: 'text',
      admin: {
        readOnly: true,
        description: 'Stored filename of the compressed clip rendition.',
      },
    },
    {
      name: 'renditionFilesize',
      type: 'number',
      admin: {
        readOnly: true,
        description: 'Byte size of the compressed clip rendition.',
      },
    },
    {
      name: 'renditionWidth',
      type: 'number',
      admin: {
        readOnly: true,
        description: 'Pixel width of the compressed clip rendition.',
      },
    },
    {
      name: 'renditionHeight',
      type: 'number',
      admin: {
        readOnly: true,
        description: 'Pixel height of the compressed clip rendition.',
      },
    },
    {
      name: 'renditionSkipped',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        readOnly: true,
        description: 'True when a rendition was not at least 30 percent smaller than the original.',
      },
    },
  ],
  hooks: {
    beforeChange: [
      ({ data, req, operation, originalDoc }) => {
        if (shouldSkipMediaDerivativeHooks(req.context)) return data
        const replaced =
          operation === 'create' ||
          mediaFileWasReplaced(originalDoc as MediaDoc | undefined, { ...originalDoc, ...data } as MediaDoc, {
            hasUpload: Boolean(req.file),
          })
        if (operation === 'update' && replaced) {
          req.context[MEDIA_FILE_REPLACED_CONTEXT_KEY] = true
          return {
            ...data,
            ...clearedMediaDerivativeFields((originalDoc || data) as MediaDoc),
          }
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, req }) => {
        if (shouldSkipMediaDerivativeHooks(req.context)) return doc
        const force = Boolean(req.context?.[MEDIA_FILE_REPLACED_CONTEXT_KEY])
        return ensureMediaDerivatives(req.payload, doc as MediaDoc, { force, req })
      },
    ],
  },
}
