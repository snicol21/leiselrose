import { createShareToken } from './invites'
import { relationId } from './studio-sets'

export function nextReceiptShareToken(opts: {
  incomingToken?: string | null
  existingToken?: string | null
  previousClientId: number | null
  nextClient: unknown
  clientChanged: boolean
}): string {
  if (opts.clientChanged) {
    const nextClientId = relationId(opts.nextClient)
    if (nextClientId !== opts.previousClientId) {
      return createShareToken()
    }
  }
  return String(opts.incomingToken || opts.existingToken || '').trim() || createShareToken()
}
