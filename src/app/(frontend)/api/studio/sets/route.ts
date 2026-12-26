import { NextResponse } from 'next/server'
import { isNailSetTag } from '@/lib/constants'
import { jsonError, parseTags, requireStaffRequest } from '@/lib/http'
import { dollarsToCents } from '@/lib/studio-sets'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { sendStudioSms } from '@/lib/sms'
import { receiptSmsBody } from '@/lib/sms-templates'
import { isVideoFile, mimeTypeFromUpload, validateStudioMediaFiles } from '@/lib/media'
import { requireLinkableStudioClient } from '@/lib/studio-clients'
import { scheduleDetailStripGeneration } from '@/lib/nail-strip-schedule'

export const maxDuration = 60

export async function POST(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const form = await request.formData()
  const clientRaw = String(form.get('clientId') || '').trim()
  const clientId = clientRaw ? Number(clientRaw) : null
  const title = String(form.get('title') || '').trim()
  const files = form.getAll('photos').filter((item): item is File => item instanceof File && item.size > 0)
  const mediaError = validateStudioMediaFiles(files)
  if (mediaError) return jsonError(mediaError)
  if (!title) return jsonError('A set title is required.')
  if (clientRaw && (!clientId || Number.isNaN(clientId))) return jsonError('Choose a valid client, or leave the client unassigned.')

  const priceCents = dollarsToCents(form.get('price') || 0)
  if (priceCents == null) return jsonError('Enter the charged amount in dollars.')
  const tipCents = dollarsToCents(form.get('tip') || 0)
  if (tipCents == null) return jsonError('Enter the tip in dollars.')

  const payload = await getPayloadClient()
  if (clientId) {
    const linked = await requireLinkableStudioClient(payload, clientId)
    if ('error' in linked) return jsonError(linked.error)
  }
  const photoIds: number[] = []
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer())
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: `${title} nail set by Leisel Rose` },
      file: {
        data: buffer,
        mimetype: mimeTypeFromUpload(file),
        name: file.name || 'set.jpg',
        size: file.size,
      },
    })
    photoIds.push(media.id)
  }

  let detailStripImage: number | null = null
  let detailStripManual = false
  const stripFile = form.get('detailStrip')
  if (stripFile instanceof File && stripFile.size > 0) {
    const buffer = Buffer.from(await stripFile.arrayBuffer())
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: `${title} close-up nail strip by Leisel Rose` },
      file: {
        data: buffer,
        mimetype: stripFile.type || 'image/png',
        name: stripFile.name || 'nail-strip.png',
        size: stripFile.size,
      },
    })
    detailStripImage = media.id
    detailStripManual = true
  }

  const hasStillPhotos = files.some((file) => !isVideoFile(file))
  const shouldGenerate = hasStillPhotos && !detailStripManual

  const created = await payload.create({
    collection: 'nail-sets',
    overrideAccess: true,
    data: {
      title,
      client: clientId,
      photos: photoIds,
      detailStripImage,
      detailStripManual,
      detailStripStatus: detailStripManual ? 'ready' : shouldGenerate ? 'generating' : 'idle',
      detailStripStartedAt: shouldGenerate ? new Date().toISOString() : null,
      completedAt: String(form.get('completedAt') || new Date().toISOString()),
      priceCents,
      tipCents,
      shape: (String(form.get('shape') || '') || null) as 'Almond' | null,
      length: (String(form.get('length') || '') || null) as 'Short' | null,
      technique: (String(form.get('technique') || '') || null) as 'Gel-X' | null,
      colorTags: parseTags(form.get('colorTags')),
      vibeTags: parseTags(form.get('vibeTags')),
      tags: form
        .getAll('tags')
        .map((value) => String(value))
        .filter(isNailSetTag),
      notes: String(form.get('notes') || ''),
      featuredInLookbook: form.get('featuredInLookbook') === 'on',
      leiselsPick: form.get('leiselsPick') === 'on',
    },
  })

  let smsStatus: string | null = null
  if (clientId && form.get('sendReceiptSms') === 'on' && created.receiptShareToken) {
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

  if (shouldGenerate) {
    scheduleDetailStripGeneration(created.id, {}, clientId)
  }

  revalidateStudioPaths({ setId: created.id, clientId })
  return NextResponse.json({ id: created.id, smsStatus })
}
