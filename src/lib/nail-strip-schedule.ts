import { after } from 'next/server'
import { generateAndStoreDetailStrip, type DetailStripGenerateOptions } from './nail-strip-generate'
import { getPayloadClient } from './payload'
import { revalidateStudioPaths } from './revalidate'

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
    }
  })
}
