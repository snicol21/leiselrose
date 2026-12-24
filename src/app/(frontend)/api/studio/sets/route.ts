import { NextResponse } from 'next/server'
import { DEFAULT_AFTERCARE } from '@/lib/constants'
import { jsonError, parseTags, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { sendStudioSms } from '@/lib/sms'
import { receiptSmsBody } from '@/lib/sms-templates'

export async function POST(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const form = await request.formData()
  const clientId = Number(form.get('clientId'))
  const title = String(form.get('title') || '').trim()
  const files = form.getAll('photos').filter((item): item is File => item instanceof File && item.size > 0)
  if (!clientId || !title || !files.length) return jsonError('Client, title, and at least one photo are required.')

  const payload = await getPayloadClient()
  const photoIds: number[] = []
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer())
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: `${title} nail set by Leisel Rose` },
      file: {
        data: buffer,
        mimetype: file.type || 'image/jpeg',
        name: file.name || 'set.jpg',
        size: file.size,
      },
    })
    photoIds.push(media.id)
  }

  const created = await payload.create({
    collection: 'nail-sets',
    overrideAccess: true,
    data: {
      title,
      client: clientId,
      photos: photoIds,
      completedAt: String(form.get('completedAt') || new Date().toISOString()),
      priceCents: Math.round(Number(form.get('price') || 0) * 100),
      durationMinutes: Number(form.get('durationMinutes') || 0),
      shape: String(form.get('shape')) as 'Almond',
      length: String(form.get('length')) as 'Short',
      technique: String(form.get('technique')) as 'Gel-X',
      colorTags: parseTags(form.get('colorTags')),
      vibeTags: parseTags(form.get('vibeTags')),
      notes: String(form.get('notes') || ''),
      aftercareTip: DEFAULT_AFTERCARE,
      featuredInLookbook: form.get('featuredInLookbook') === 'on',
      leiselsPick: form.get('leiselsPick') === 'on',
    },
  })

  let smsStatus: string | null = null
  if (form.get('sendReceiptSms') === 'on' && created.receiptShareToken) {
    const client = await payload.findByID({
      collection: 'users',
      id: clientId,
      overrideAccess: true,
    })
    const sms = await sendStudioSms({
      payload,
      client,
      kind: 'receipt',
      body: receiptSmsBody(created.receiptShareToken, created.title),
    })
    smsStatus = sms.status
  }

  return NextResponse.json({ id: created.id, smsStatus })
}
