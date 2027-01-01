import 'dotenv/config'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import config from '../src/payload.config'
import {
  INTEGRATION_APPOINTMENT_NOTE,
  INTEGRATION_ARTIFACT_DIR,
  INTEGRATION_CLIENT_EMAIL,
  INTEGRATION_CLIENT_FIRST_NAME,
  INTEGRATION_CLIENT_LAST_NAME,
  INTEGRATION_CLIENT_PASSWORD,
  INTEGRATION_CLIENT_PHONE,
  INTEGRATION_CREDENTIALS_FILE,
  INTEGRATION_DISABLED_CLIENT_EMAIL,
  INTEGRATION_DISABLED_CLIENT_PASSWORD,
  INTEGRATION_DISABLED_CLIENT_PHONE,
  INTEGRATION_LOOKBOOK_TITLE,
  INTEGRATION_LOOKBOOK_VIDEO_TITLE,
  INTEGRATION_OTHER_CLIENT_EMAIL,
  INTEGRATION_OTHER_CLIENT_FIRST_NAME,
  INTEGRATION_OTHER_CLIENT_LAST_NAME,
  INTEGRATION_OTHER_CLIENT_PASSWORD,
  INTEGRATION_OTHER_CLIENT_PHONE,
  INTEGRATION_OTHER_SET_TITLE,
  INTEGRATION_PRIVATE_SET_TITLE,
  INTEGRATION_STAFF_EMAIL,
  INTEGRATION_STAFF_PASSWORD,
  INTEGRATION_STAFF_PHONE,
  INTEGRATION_CLIENT_STORAGE_FILE,
  INTEGRATION_STAFF_STORAGE_FILE,
} from '../src/lib/integration-fixtures'
import { resolveFfmpegBinary } from '../src/lib/ffmpeg-binary'
import { resetOutboundCapture } from '../src/lib/outbound-capture'
import { playwrightStorageState } from '../src/lib/playwright-storage'
import { issueUserSession } from '../src/lib/session'
import { assertSafeTestDatabase } from '../src/lib/test-mode'
import type { User } from '../src/payload-types'

async function pngBuffer(fill: string, label: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200">
    <rect width="900" height="1200" fill="#0B0B0D"/>
    <rect x="80" y="120" width="740" height="960" rx="48" fill="${fill}"/>
    <text x="450" y="640" text-anchor="middle" fill="#FAFAFA" font-family="Georgia, serif" font-size="48">${label}</text>
  </svg>`
  return sharp(Buffer.from(svg)).png().toBuffer()
}

async function tinyMp4Buffer(): Promise<Buffer> {
  const binary = await resolveFfmpegBinary()
  if (!binary) {
    throw new Error('ffmpeg could not create the integration test clip: no ffmpeg binary')
  }
  const outfile = path.join('/tmp', `itest-clip-${Date.now()}.mp4`)
  const result = spawnSync(
    binary,
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=0xF4B2A1:s=480x640:d=1',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      outfile,
    ],
    { encoding: 'utf8' },
  )
  if (result.status !== 0) {
    throw new Error(
      `ffmpeg could not create the integration test clip: ${result.error?.message || result.stderr || result.stdout || 'unknown error'}`,
    )
  }
  return readFileSync(outfile)
}

async function upsertUser(
  payload: Payload,
  data: {
    email: string
    password: string
    firstName: string
    lastName: string
    displayName: string
    role: 'admin' | 'client'
    phone: string
    accountEnabled: boolean
    smsOptIn?: boolean
  },
) {
  const existing = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { email: { equals: data.email } },
  })
  const fields = {
    email: data.email,
    password: data.password,
    firstName: data.firstName,
    lastName: data.lastName,
    displayName: data.displayName,
    role: data.role,
    phone: data.phone,
    accountEnabled: data.accountEnabled,
    smsOptIn: data.smsOptIn ?? true,
    smsOptedOutAt: null,
  }
  if (existing.docs[0]) {
    return (await payload.update({
      collection: 'users',
      id: existing.docs[0].id,
      overrideAccess: true,
      context: { seed: true },
      data: fields,
    })) as User
  }
  return (await payload.create({
    collection: 'users',
    overrideAccess: true,
    context: { seed: true },
    data: fields,
  })) as User
}

async function clearLoginCodes(payload: Payload, values: string[]) {
  for (const value of values) {
    const phoneRows = await payload.find({
      collection: 'login-codes',
      overrideAccess: true,
      limit: 100,
      where: { phone: { equals: value } },
    })
    const emailRows = await payload.find({
      collection: 'login-codes',
      overrideAccess: true,
      limit: 100,
      where: { email: { equals: value } },
    })
    for (const row of [...phoneRows.docs, ...emailRows.docs]) {
      await payload.delete({ collection: 'login-codes', id: row.id, overrideAccess: true })
    }
  }
}

async function ensureMedia(
  payload: Payload,
  filename: string,
  data: Buffer,
  mimetype: string,
  alt: string,
) {
  const existing = await payload.find({
    collection: 'media',
    overrideAccess: true,
    limit: 1,
    where: { filename: { equals: filename } },
  })
  if (existing.docs[0]) return existing.docs[0]
  return payload.create({
    collection: 'media',
    overrideAccess: true,
    data: { alt },
    file: { data, mimetype, name: filename, size: data.length },
  })
}

async function ensureSet(
  payload: Payload,
  opts: {
    title: string
    clientId: number
    photoIds: number[]
    featuredInLookbook: boolean
  },
) {
  const existing = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    limit: 1,
    where: { title: { equals: opts.title } },
  })
  const data = {
    title: opts.title,
    client: opts.clientId,
    photos: opts.photoIds,
    completedAt: new Date().toISOString(),
    priceCents: 5500,
    tipCents: 500,
    shape: 'Almond' as const,
    length: 'Medium' as const,
    technique: 'Gel-X' as const,
    featuredInLookbook: opts.featuredInLookbook,
    notes: 'Integration test fixture. Safe to reset.',
  }
  if (existing.docs[0]) {
    return payload.update({
      collection: 'nail-sets',
      id: existing.docs[0].id,
      overrideAccess: true,
      data,
    })
  }
  return payload.create({
    collection: 'nail-sets',
    overrideAccess: true,
    data,
  })
}

async function ensureAppointment(payload: Payload, clientId: number) {
  const existing = await payload.find({
    collection: 'appointments',
    overrideAccess: true,
    limit: 1,
    where: { notes: { equals: INTEGRATION_APPOINTMENT_NOTE } },
  })
  const data = {
    client: clientId,
    scheduledFor: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    plannedStyle: 'ITEST Gel-X refresh',
    estimatedMinutes: 90,
    status: 'scheduled' as const,
    notes: INTEGRATION_APPOINTMENT_NOTE,
  }
  if (existing.docs[0]) {
    return payload.update({
      collection: 'appointments',
      id: existing.docs[0].id,
      overrideAccess: true,
      data,
    })
  }
  return payload.create({
    collection: 'appointments',
    overrideAccess: true,
    data,
  })
}

function writePlaywrightAuth(
  staffToken: string,
  clientToken: string,
  ids: { clientId: number; otherClientId: number },
) {
  mkdirSync(path.resolve(process.cwd(), INTEGRATION_ARTIFACT_DIR), { recursive: true })
  writeFileSync(
    path.resolve(process.cwd(), INTEGRATION_STAFF_STORAGE_FILE),
    `${JSON.stringify(playwrightStorageState(staffToken), null, 2)}\n`,
  )
  writeFileSync(
    path.resolve(process.cwd(), INTEGRATION_CLIENT_STORAGE_FILE),
    `${JSON.stringify(playwrightStorageState(clientToken), null, 2)}\n`,
  )
  writeFileSync(
    path.resolve(process.cwd(), INTEGRATION_CREDENTIALS_FILE),
    `${JSON.stringify(
      {
        staffEmail: INTEGRATION_STAFF_EMAIL,
        staffPassword: INTEGRATION_STAFF_PASSWORD,
        clientEmail: INTEGRATION_CLIENT_EMAIL,
        clientPhone: INTEGRATION_CLIENT_PHONE,
        staffCookie: staffToken,
        clientCookie: clientToken,
        storageState: INTEGRATION_STAFF_STORAGE_FILE,
        clientStorageState: INTEGRATION_CLIENT_STORAGE_FILE,
        otherClientId: ids.otherClientId,
        clientId: ids.clientId,
      },
      null,
      2,
    )}\n`,
  )
}

async function ensureHeart(payload: Payload, setId: number, userId: number) {
  const existing = await payload.find({
    collection: 'nail-set-reactions',
    overrideAccess: true,
    limit: 1,
    where: {
      and: [{ set: { equals: setId } }, { user: { equals: userId } }],
    },
  })
  if (existing.docs[0]) return existing.docs[0]
  return payload.create({
    collection: 'nail-set-reactions',
    overrideAccess: true,
    data: { set: setId, user: userId },
  })
}

async function main() {
  assertSafeTestDatabase('integration test seed')
  resetOutboundCapture()
  if (!process.env.PAYLOAD_SECRET?.trim()) {
    throw new Error('PAYLOAD_SECRET is required for the integration test seed.')
  }

  const payload = await getPayload({ config })
  const staff = await upsertUser(payload, {
    email: INTEGRATION_STAFF_EMAIL,
    password: INTEGRATION_STAFF_PASSWORD,
    firstName: 'Integration',
    lastName: 'Staff',
    displayName: 'Integration Staff',
    role: 'admin',
    phone: INTEGRATION_STAFF_PHONE,
    accountEnabled: true,
  })
  const client = await upsertUser(payload, {
    email: INTEGRATION_CLIENT_EMAIL,
    password: INTEGRATION_CLIENT_PASSWORD,
    firstName: INTEGRATION_CLIENT_FIRST_NAME,
    lastName: INTEGRATION_CLIENT_LAST_NAME,
    displayName: 'Test Client',
    role: 'client',
    phone: INTEGRATION_CLIENT_PHONE,
    accountEnabled: true,
  })
  const other = await upsertUser(payload, {
    email: INTEGRATION_OTHER_CLIENT_EMAIL,
    password: INTEGRATION_OTHER_CLIENT_PASSWORD,
    firstName: INTEGRATION_OTHER_CLIENT_FIRST_NAME,
    lastName: INTEGRATION_OTHER_CLIENT_LAST_NAME,
    displayName: 'Other Client',
    role: 'client',
    phone: INTEGRATION_OTHER_CLIENT_PHONE,
    accountEnabled: true,
  })
  await upsertUser(payload, {
    email: INTEGRATION_DISABLED_CLIENT_EMAIL,
    password: INTEGRATION_DISABLED_CLIENT_PASSWORD,
    firstName: 'Disabled',
    lastName: 'Client',
    displayName: 'Disabled Client',
    role: 'client',
    phone: INTEGRATION_DISABLED_CLIENT_PHONE,
    accountEnabled: false,
    smsOptIn: true,
  })

  await clearLoginCodes(payload, [
    INTEGRATION_CLIENT_PHONE,
    INTEGRATION_OTHER_CLIENT_PHONE,
    INTEGRATION_DISABLED_CLIENT_PHONE,
    INTEGRATION_STAFF_PHONE,
    INTEGRATION_CLIENT_EMAIL,
    INTEGRATION_STAFF_EMAIL,
  ])

  const lookbookPng = await pngBuffer('#C96B78', 'ITEST')
  const lookbookMedia = await ensureMedia(
    payload,
    'itest-lookbook.png',
    lookbookPng,
    'image/png',
    'ITEST lookbook still by Leisel Rose',
  )
  const posterMedia = await ensureMedia(
    payload,
    'itest-lookbook-clip-poster.png',
    lookbookPng,
    'image/png',
    'ITEST lookbook clip poster by Leisel Rose',
  )
  const videoMedia = await ensureMedia(
    payload,
    'itest-lookbook-clip.mp4',
    await tinyMp4Buffer(),
    'video/mp4',
    'ITEST lookbook clip by Leisel Rose',
  )
  const renditionMedia = await ensureMedia(
    payload,
    'itest-lookbook-clip-rendition.mp4',
    await tinyMp4Buffer(),
    'video/mp4',
    'ITEST lookbook clip rendition by Leisel Rose',
  )
  await payload.update({
    collection: 'media',
    id: videoMedia.id,
    overrideAccess: true,
    data: {
      ...(posterMedia.sizes ? { sizes: posterMedia.sizes } : {}),
      renditionUrl: renditionMedia.url || '/api/media/file/itest-lookbook-clip-rendition.mp4',
      renditionFilename: renditionMedia.filename || 'itest-lookbook-clip-rendition.mp4',
      renditionFilesize: renditionMedia.filesize || null,
    },
  })

  const lookbookSet = await ensureSet(payload, {
    title: INTEGRATION_LOOKBOOK_TITLE,
    clientId: client.id,
    photoIds: [lookbookMedia.id],
    featuredInLookbook: true,
  })
  await ensureHeart(payload, lookbookSet.id, client.id)
  await ensureSet(payload, {
    title: INTEGRATION_LOOKBOOK_VIDEO_TITLE,
    clientId: client.id,
    photoIds: [videoMedia.id, posterMedia.id],
    featuredInLookbook: true,
  })
  const privateSet = await ensureSet(payload, {
    title: INTEGRATION_PRIVATE_SET_TITLE,
    clientId: client.id,
    photoIds: [lookbookMedia.id],
    featuredInLookbook: false,
  })
  const otherSet = await ensureSet(payload, {
    title: INTEGRATION_OTHER_SET_TITLE,
    clientId: other.id,
    photoIds: [lookbookMedia.id],
    featuredInLookbook: false,
  })
  await ensureAppointment(payload, client.id)

  const session = await issueUserSession(payload, staff)
  const clientSession = await issueUserSession(payload, client)
  writePlaywrightAuth(session.token, clientSession.token, {
    clientId: client.id,
    otherClientId: other.id,
  })

  console.log('Seeded integration test staff, clients, lookbook fixtures, a heart, and a booking.')
  console.log(`Staff email: ${INTEGRATION_STAFF_EMAIL}`)
  console.log(`Client phone: ${INTEGRATION_CLIENT_PHONE}`)
  console.log(`VERIFY_PWA_STAFF_COOKIE=${session.token}`)
  console.log(`VERIFY_PWA_STORAGE_STATE=${INTEGRATION_STAFF_STORAGE_FILE}`)
  console.log(`VERIFY_PWA_CLIENT_STORAGE_STATE=${INTEGRATION_CLIENT_STORAGE_FILE}`)
  console.log(`Private receipt token: ${privateSet.receiptShareToken}`)
  console.log(`Other client set id: ${otherSet.id}`)
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
