import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'

async function upsertStaff(opts: {
  email: string
  password: string
  displayName: string
  role: 'admin' | 'co_admin'
  phone?: string
}) {
  const payload = await getPayload({ config })
  const existing = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { email: { equals: opts.email } },
  })

  if (existing.docs[0]) {
    await payload.update({
      collection: 'users',
      id: existing.docs[0].id,
      overrideAccess: true,
      context: { seed: true },
      data: {
        displayName: opts.displayName,
        role: opts.role,
        password: opts.password,
        phone: opts.phone,
        accountEnabled: true,
      },
    })
    return
  }

  await payload.create({
    collection: 'users',
    overrideAccess: true,
    context: { seed: true },
    data: {
      email: opts.email,
      password: opts.password,
      displayName: opts.displayName,
      role: opts.role,
      phone: opts.phone,
      accountEnabled: true,
    },
  })
}

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL
  const adminPassword = process.env.SEED_ADMIN_PASSWORD
  const coadminEmail = process.env.SEED_COADMIN_EMAIL
  const coadminPassword = process.env.SEED_COADMIN_PASSWORD

  if (!adminEmail || !adminPassword || !coadminEmail || !coadminPassword) {
    throw new Error(
      'Set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_COADMIN_EMAIL, and SEED_COADMIN_PASSWORD before seeding.',
    )
  }

  await upsertStaff({
    email: adminEmail,
    password: adminPassword,
    displayName: process.env.SEED_ADMIN_NAME || 'Leisel',
    role: 'admin',
    phone: process.env.SEED_ADMIN_PHONE,
  })
  await upsertStaff({
    email: coadminEmail,
    password: coadminPassword,
    displayName: process.env.SEED_COADMIN_NAME || 'Spencer',
    role: 'co_admin',
    phone: process.env.SEED_COADMIN_PHONE,
  })

  console.log('Seeded studio admin and co-admin from environment variables.')
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
