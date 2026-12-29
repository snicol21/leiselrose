import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { jsonError, requireStaffRequest, studioPrivateJson } from '@/lib/http'
import {
  studioBlobReadWriteToken,
  studioBlobTokenConstraints,
  studioDirectUploadEnabled,
} from '@/lib/studio-blob'

export const maxDuration = 60

export async function GET() {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  return studioPrivateJson({ enabled: studioDirectUploadEnabled() })
}

export async function POST(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const token = studioBlobReadWriteToken()
  if (!token) return jsonError('Direct photo upload is not configured.', 503)

  const body = (await request.json().catch(() => null)) as HandleUploadBody | null
  if (!body) return jsonError('Could not start that upload.')

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      token,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const staff = await requireStaffRequest()
        if (staff.error) throw new Error('Studio access required.')
        return studioBlobTokenConstraints(pathname, clientPayload)
      },
    })
    return studioPrivateJson(jsonResponse)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not start that upload.'
    const status = message === 'Studio access required.' ? 401 : 400
    return jsonError(message, status)
  }
}
