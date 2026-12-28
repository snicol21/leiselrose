import { NextResponse } from 'next/server'
import type { NailSetTag } from '@/lib/constants'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { sendStudioSms } from '@/lib/sms'
import { receiptSmsBody } from '@/lib/sms-templates'
import { validateStudioMediaFiles } from '@/lib/media'
import {
  createStudioMediaFromDirectUpload,
  createStudioMediaFromUpload,
  posterFilesFromForm,
} from '@/lib/studio-media-upload'
import { requireLinkableStudioClient } from '@/lib/studio-clients'
import {
  mediaFromStudioJson,
  requestWantsJson,
  studioSetWriteFieldsFromForm,
  studioSetWriteFieldsFromJson,
  type StudioSetWriteFields,
} from '@/lib/studio-set-request'
import type { StudioDirectMediaRef } from '@/lib/studio-blob'

export const maxDuration = 60

async function createSetFromUploads(
  fields: StudioSetWriteFields,
  files: File[],
  posters: Array<File | null>,
  mediaRefs: StudioDirectMediaRef[],
) {
  if (!fields.title) return jsonError('A set title is required.')
  if (fields.clientRaw && (!fields.clientId || Number.isNaN(fields.clientId))) {
    return jsonError('Choose a valid client, or leave the client unassigned.')
  }
  if (fields.priceCents == null) return jsonError('Enter the charged amount in dollars.')
  if (fields.tipCents == null) return jsonError('Enter the tip in dollars.')

  const payload = await getPayloadClient()
  if (fields.clientId) {
    const linked = await requireLinkableStudioClient(payload, fields.clientId)
    if ('error' in linked) return jsonError(linked.error)
  }

  const photoIds: number[] = []
  const alt = `${fields.title} nail set by Leisel Rose`
  if (mediaRefs.length) {
    for (const media of mediaRefs) {
      const created = await createStudioMediaFromDirectUpload(payload, media, alt)
      photoIds.push(created.id)
    }
  } else {
    for (const [index, file] of files.entries()) {
      const created = await createStudioMediaFromUpload(payload, file, posters[index] || null, alt)
      photoIds.push(created.id)
    }
  }

  const created = await payload.create({
    collection: 'nail-sets',
    overrideAccess: true,
    data: {
      title: fields.title,
      client: fields.clientId,
      photos: photoIds,
      completedAt: fields.completedAt,
      priceCents: fields.priceCents,
      tipCents: fields.tipCents,
      shape: (fields.shape || null) as 'Almond' | null,
      length: (fields.length || null) as 'Short' | null,
      technique: (fields.technique || null) as 'Gel-X' | null,
      colorTags: fields.colorTags,
      vibeTags: fields.vibeTags,
      tags: fields.tags as NailSetTag[],
      notes: fields.notes,
      featuredInLookbook: fields.featuredInLookbook,
      leiselsPick: fields.leiselsPick,
    },
  })

  let smsStatus: string | null = null
  if (fields.clientId && fields.sendReceiptSms && created.receiptShareToken) {
    const client = await payload.findByID({
      collection: 'users',
      id: fields.clientId,
      overrideAccess: true,
    })
    const sms = await sendStudioSms({
      payload,
      client,
      kind: 'receipt',
      body: receiptSmsBody(created.receiptShareToken, created.title, {
        firstName: client.firstName,
        lastName: client.lastName,
        displayName: client.displayName,
      }),
    })
    smsStatus = sms.status
  }

  revalidateStudioPaths({ setId: created.id, clientId: fields.clientId })
  return NextResponse.json({ id: created.id, smsStatus })
}

export async function POST(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  try {
    if (requestWantsJson(request)) {
      const body = await request.json().catch(() => ({}))
      const fields = studioSetWriteFieldsFromJson(body)
      const mediaRefs = mediaFromStudioJson(body)
      if (!mediaRefs) return jsonError('Could not read the uploaded photos.')
      return await createSetFromUploads(fields, [], [], mediaRefs)
    }

    const form = await request.formData()
    const files = form.getAll('photos').filter((item): item is File => item instanceof File && item.size > 0)
    const mediaError = validateStudioMediaFiles(files)
    if (mediaError) return jsonError(mediaError)
    return await createSetFromUploads(
      studioSetWriteFieldsFromForm(form),
      files,
      posterFilesFromForm(form, files.length),
      [],
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save this set.'
    return jsonError(message)
  }
}
