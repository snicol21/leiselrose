import { revalidatePath, revalidateTag } from 'next/cache'
import { LOOKBOOK_CACHE_TAG } from './cache-tags'

export function revalidateStudioPaths(opts?: {
  setId?: string | number | null
  clientId?: string | number | null
  previousClientId?: string | number | null
}) {
  revalidateTag(LOOKBOOK_CACHE_TAG, 'max')
  revalidatePath('/')
  revalidatePath('/lookbook')
  revalidatePath('/lookbook/[id]', 'page')
  revalidatePath('/sets/[id]', 'page')
  revalidatePath('/studio')
  revalidatePath('/studio/sets')
  revalidatePath('/studio/sets/[id]', 'page')
  revalidatePath('/studio/clients')
  revalidatePath('/studio/clients/[id]', 'page')
  revalidatePath('/studio/appointments')
  revalidatePath('/my-nails')

  if (opts?.setId != null) {
    revalidatePath(`/lookbook/${opts.setId}`)
    revalidatePath(`/sets/${opts.setId}`)
    revalidatePath(`/studio/sets/${opts.setId}`)
  }
  if (opts?.clientId != null && opts.clientId !== '') {
    revalidatePath(`/studio/clients/${opts.clientId}`)
  }
  if (
    opts?.previousClientId != null &&
    opts.previousClientId !== '' &&
    String(opts.previousClientId) !== String(opts.clientId ?? '')
  ) {
    revalidatePath(`/studio/clients/${opts.previousClientId}`)
  }
}
