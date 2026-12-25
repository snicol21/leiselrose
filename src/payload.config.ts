import { postgresAdapter, sql } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Appointments } from './collections/Appointments'
import { LoginCodes } from './collections/LoginCodes'
import { Media } from './collections/Media'
import { NailSets } from './collections/NailSets'
import { SmsMessages } from './collections/SmsMessages'
import { Users } from './collections/Users'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim() || ''

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' · Leisel Rose Studio',
    },
  },
  collections: [Users, Media, NailSets, Appointments, SmsMessages, LoginCodes],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
  }),
  onInit: async (payload) => {
    // Production does not push schema. Keep Lookbook media reads and optional set imports working.
    const statements = [
      ...(blobToken ? [`ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "_objectkey" varchar`] : []),
      `ALTER TABLE "nail_sets" ALTER COLUMN "client_id" DROP NOT NULL`,
      `ALTER TABLE "nail_sets" ALTER COLUMN "price_cents" DROP NOT NULL`,
      `ALTER TABLE "nail_sets" ALTER COLUMN "price_cents" SET DEFAULT 0`,
      `ALTER TABLE "nail_sets" ALTER COLUMN "duration_minutes" DROP NOT NULL`,
      `ALTER TABLE "nail_sets" ALTER COLUMN "shape" DROP NOT NULL`,
      `ALTER TABLE "nail_sets" ALTER COLUMN "length" DROP NOT NULL`,
      `ALTER TABLE "nail_sets" ALTER COLUMN "technique" DROP NOT NULL`,
    ]
    for (const statement of statements) {
      try {
        await payload.db.drizzle.execute(sql.raw(statement))
      } catch (error) {
        payload.logger.warn({
          err: error,
          msg: `Schema compatibility statement skipped: ${statement}`,
        })
      }
    }
  },
  plugins: [
    vercelBlobStorage({
      enabled: Boolean(blobToken),
      collections: {
        media: true,
      },
      token: blobToken,
      clientUploads: true,
    }),
  ],
  sharp,
  graphQL: {
    disable: true,
  },
})
