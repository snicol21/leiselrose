import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import {
  generateAndStoreDetailStrip,
  isSetDetailStripGeneratingStale,
  renderAndStoreDetailStripFromTiles,
} from '@/lib/nail-strip-generate'
import { parseDetailStripTiles } from '@/lib/nail-strip-tiles'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { relationId, toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export const maxDuration = 180

async function loadSet(id: string) {
  const payload = await getPayloadClient()
  try {
    const set = await payload.findByID({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
    })
    return { payload, set: set as NailSet }
  } catch {
    return { payload, set: null }
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const { payload, set } = await loadSet(id)
  if (!set) return jsonError('Set not found.', 404)

  const body = (await request.json().catch(() => ({}))) as {
    photoId?: string | number
    force?: boolean
    tiles?: unknown
  }

  const generatingFresh =
    set.detailStripStatus === 'generating' && !isSetDetailStripGeneratingStale(set)

  try {
    if (generatingFresh) {
      return NextResponse.json({
        set: toStudioSetRecord(set),
        skipped: true,
        message: 'A close-up strip is already generating.',
      })
    }

    if (body.tiles !== undefined) {
      const tiles = parseDetailStripTiles(body.tiles)
      if (!tiles) return jsonError('Choose between 1 and 5 nail tiles.')
      const result = await renderAndStoreDetailStripFromTiles(payload, id, tiles)
      const updated = await loadSet(id)
      revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })

      if (result.skipped) {
        return NextResponse.json({
          set: updated.set ? toStudioSetRecord(updated.set) : null,
          skipped: true,
          message: result.message,
        })
      }

      if (result.status !== 'ready') {
        return NextResponse.json(
          {
            error: result.message || 'Could not save the edited nail strip.',
            set: updated.set ? toStudioSetRecord(updated.set) : null,
          },
          { status: 422 },
        )
      }

      return NextResponse.json({
        set: updated.set ? toStudioSetRecord(updated.set) : null,
        slices: result.slices || null,
        tiles: result.tiles || null,
      })
    }

    const photoIdRaw = body.photoId
    const photoId =
      photoIdRaw == null || photoIdRaw === ''
        ? null
        : Number(photoIdRaw)
    if (photoId != null && (!Number.isFinite(photoId) || photoId <= 0)) {
      return jsonError('Choose a valid photo.')
    }

    const result = await generateAndStoreDetailStrip(payload, id, {
      photoId,
      force: Boolean(body.force),
    })

    const updated = await loadSet(id)
    revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })

    if (result.skipped) {
      return NextResponse.json({
        set: updated.set ? toStudioSetRecord(updated.set) : null,
        skipped: true,
        message: result.message,
      })
    }

    if (result.status !== 'ready') {
      return NextResponse.json(
        {
          error: result.message || 'Could not detect clear nails.',
          set: updated.set ? toStudioSetRecord(updated.set) : null,
        },
        { status: 422 },
      )
    }

    return NextResponse.json({
      set: updated.set ? toStudioSetRecord(updated.set) : null,
      slices: result.slices || null,
      tiles: result.tiles || null,
    })
  } catch (error) {
    console.error('[detail-strip] request failed:', {
      setId: id,
      message: error instanceof Error ? error.message : String(error),
    })
    try {
      const latest = await loadSet(id)
      if (latest.set?.detailStripStatus === 'generating') {
        const hadStrip = Boolean(relationId(latest.set.detailStripImage) || latest.set.detailStripImage)
        await payload.update({
          collection: 'nail-sets',
          id,
          overrideAccess: true,
          data: {
            detailStripStatus: hadStrip ? 'ready' : 'failed',
            detailStripStartedAt: null,
          },
        })
      }
    } catch (recoverError) {
      console.error('[detail-strip] request recovery failed:', recoverError)
    }
    const updated = await loadSet(id)
    revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })
    return NextResponse.json(
      {
        error: 'Could not update the close-up strip. Please try again.',
        set: updated.set ? toStudioSetRecord(updated.set) : null,
      },
      { status: 500 },
    )
  }
}
