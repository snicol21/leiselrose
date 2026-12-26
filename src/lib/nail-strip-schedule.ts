import { after } from 'next/server'
import {
  generateAndStoreDetailStrip,
  markDetailStripGenerating,
  type DetailStripGenerateOptions,
} from './nail-strip-generate'
import { getPayloadClient } from './payload'
import { revalidateStudioPaths } from './revalidate'
import { relationId } from './studio-sets'

export function scheduleDetailStripGeneration(
  setId: number | string,
  options: DetailStripGenerateOptions = {},
  clientId?: number | null,
) {
  after(async () => {
    try {
      const payload = await getPayloadClient()
      await generateAndStoreDetailStrip(payload, setId, options)
      revalidateStudioPaths({ setId, clientId })
    } catch (error) {
      console.error('Detail strip generation failed.', error)
      try {
        const payload = await getPayloadClient()
        const set = await payload.findByID({
          collection: 'nail-sets',
          id: setId,
          overrideAccess: true,
          depth: 0,
        })
        const hadStrip = Boolean(relationId(set.detailStripImage) || set.detailStripImage)
        await payload.update({
          collection: 'nail-sets',
          id: setId,
          overrideAccess: true,
          data: {
            detailStripStatus: hadStrip ? 'ready' : 'failed',
            detailStripStartedAt: null,
          },
        })
      } catch (recoverError) {
        console.error('Detail strip status recovery failed.', recoverError)
      }
    }
  })
}

export { markDetailStripGenerating }
