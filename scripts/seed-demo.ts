import 'dotenv/config'
import { getPayload } from 'payload'
import sharp from 'sharp'
import config from '../src/payload.config'
type DemoSet = {
  title: string
  shape: 'Almond' | 'Coffin' | 'Square' | 'Stiletto' | 'Round' | 'Oval'
  length: 'Short' | 'Medium' | 'Long'
  technique: 'Gel-X' | 'Builder Gel' | 'Gel Polish' | 'Acrylic' | 'Nail Art'
  colorTags: string[]
  vibeTags: string[]
  durationMinutes: number
  priceCents: number
  tipCents: number
  daysAgo: number
  pick?: boolean
  tags?: Array<
    | 'holiday'
    | 'christmas'
    | 'halloween'
    | 'valentines'
    | 'spring'
    | 'summer'
    | 'fall'
    | 'winter'
    | 'french'
    | 'chrome'
    | 'floral'
    | '3d-art'
    | 'cat-eye'
    | 'glitter'
    | 'minimal'
    | 'bridal'
    | 'pastel'
    | 'bold'
  >
  fill: string
  accent: string
}

const DEMO_SETS: DemoSet[] = [
  {
    title: 'Peach Glass Almonds',
    shape: 'Almond',
    length: 'Medium',
    technique: 'Gel-X',
    colorTags: ['peachy', 'sheer'],
    vibeTags: ['glossy', 'soft'],
    durationMinutes: 95,
    priceCents: 6500,
    tipCents: 1000,
    daysAgo: 2,
    pick: true,
    tags: ['christmas', 'holiday', 'pastel'],
    fill: '#FFB4A2',
    accent: '#FF9E8A',
  },
  {
    title: 'Noir Cherry Coffin',
    shape: 'Coffin',
    length: 'Long',
    technique: 'Builder Gel',
    colorTags: ['cherry', 'black'],
    vibeTags: ['dramatic', 'glossy'],
    durationMinutes: 120,
    priceCents: 8000,
    tipCents: 1500,
    daysAgo: 6,
    pick: true,
    fill: '#3A1218',
    accent: '#FF9E8A',
  },
  {
    title: 'Milk Bath Squares',
    shape: 'Square',
    length: 'Short',
    technique: 'Gel Polish',
    colorTags: ['milky', 'white'],
    vibeTags: ['clean', 'minimal'],
    durationMinutes: 55,
    priceCents: 4000,
    tipCents: 500,
    daysAgo: 9,
    fill: '#F4E8E4',
    accent: '#FFB4A2',
  },
  {
    title: 'Rosewater Stiletto Art',
    shape: 'Stiletto',
    length: 'Long',
    technique: 'Nail Art',
    colorTags: ['rose', 'gold'],
    vibeTags: ['romantic', 'detailed'],
    durationMinutes: 140,
    priceCents: 9000,
    tipCents: 2000,
    daysAgo: 12,
    pick: true,
    fill: '#C96B78',
    accent: '#F6D38B',
  },
  {
    title: 'Cloud Oval Gel',
    shape: 'Oval',
    length: 'Short',
    technique: 'Gel Polish',
    colorTags: ['blush', 'cream'],
    vibeTags: ['everyday', 'soft'],
    durationMinutes: 50,
    priceCents: 3800,
    tipCents: 0,
    daysAgo: 16,
    fill: '#F7D7D0',
    accent: '#FFFFFF',
  },
  {
    title: 'Cocoa Round Acrylic',
    shape: 'Round',
    length: 'Medium',
    technique: 'Acrylic',
    colorTags: ['cocoa', 'nude'],
    vibeTags: ['warm', 'classic'],
    durationMinutes: 110,
    priceCents: 7000,
    tipCents: 1000,
    daysAgo: 20,
    fill: '#8C5A4A',
    accent: '#FFB4A2',
  },
]

function nailSvg(fill: string, accent: string, title: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
  <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
    <rect width="900" height="1200" fill="#0B0B0D"/>
    <rect x="70" y="80" width="760" height="1040" rx="48" fill="#131317" stroke="#FAFAFA" stroke-opacity="0.16"/>
    <g transform="translate(180 250)">
      ${[0, 1, 2, 3, 4]
        .map((i) => {
          const x = i * 110
          return `<rect x="${x}" y="${40 + (i % 2) * 18}" width="78" height="210" rx="39" fill="${fill}"/>
                  <rect x="${x + 16}" y="${62 + (i % 2) * 18}" width="18" height="70" rx="9" fill="${accent}" opacity="0.7"/>`
        })
        .join('')}
    </g>
    <text x="450" y="980" text-anchor="middle" fill="#FAFAFA" font-family="Georgia, serif" font-size="42">${title}</text>
    <text x="450" y="1035" text-anchor="middle" fill="#FF9E8A" font-family="sans-serif" font-size="24">Leisel Rose</text>
  </svg>`
}

async function main() {
  if (process.env.SEED_DEMO !== 'true') {
    console.log('SEED_DEMO is not true; skipping demo lookbook.')
    process.exit(0)
  }

  const payload = await getPayload({ config })
  const existing = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    limit: 1,
  })
  if (existing.totalDocs > 0) {
    console.log('Nail sets already exist; skipping demo seed.')
    process.exit(0)
  }

  const clients = []
  for (const [index, name] of ['Avery Lane', 'Jordan Miles', 'Riley Chen'].entries()) {
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: name,
        email: `client${index + 1}@example.com`,
        password: `demo-client-password-${index + 1}`,
        role: 'client',
        phone: `+1555555010${index + 1}`,
        smsOptIn: true,
        inviteAcceptedAt: new Date().toISOString(),
        accountEnabled: true,
      },
    })
    clients.push(client)
  }

  for (const [index, demo] of DEMO_SETS.entries()) {
    const png = await sharp(Buffer.from(nailSvg(demo.fill, demo.accent, demo.title))).png().toBuffer()
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: `${demo.title} by Leisel Rose` },
      file: {
        data: png,
        mimetype: 'image/png',
        name: `demo-set-${index + 1}.png`,
        size: png.length,
      },
    })

    const completedAt = new Date(Date.now() - demo.daysAgo * 24 * 60 * 60 * 1000).toISOString()
    await payload.create({
      collection: 'nail-sets',
      overrideAccess: true,
      data: {
        title: demo.title,
        client: clients[index % clients.length].id,
        photos: [media.id],
        completedAt,
        priceCents: demo.priceCents,
        tipCents: demo.tipCents,
        durationMinutes: demo.durationMinutes,
        shape: demo.shape,
        length: demo.length,
        technique: demo.technique,
        colorTags: demo.colorTags.map((tag) => ({ tag })),
        vibeTags: demo.vibeTags.map((tag) => ({ tag })),
        tags: demo.tags,
        featuredInLookbook: true,
        leiselsPick: Boolean(demo.pick),
        notes: 'Demo studio note for local preview.',
      },
    })
  }

  await payload.create({
    collection: 'appointments',
    overrideAccess: true,
    data: {
      client: clients[0].id,
      scheduledFor: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      plannedStyle: 'Peachy Gel-X refresh',
      estimatedMinutes: 90,
      status: 'scheduled',
      notes: 'Demo appointment',
    },
  })

  console.log('Seeded fictional demo clients, lookbook sets, and one appointment.')
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
