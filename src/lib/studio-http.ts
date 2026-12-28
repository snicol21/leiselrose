export type StudioJsonPayload = {
  error?: string
  id?: number
  smsStatus?: string | null
  set?: unknown
  [key: string]: unknown
}

export async function readStudioJson(response: Response): Promise<StudioJsonPayload> {
  const text = await response.text().catch(() => '')
  if (!text.trim()) return {}
  try {
    const parsed = JSON.parse(text) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as StudioJsonPayload
    }
    return {}
  } catch {
    return {}
  }
}

export function studioHttpErrorMessage(
  status: number,
  payloadError: string | undefined,
  fallback: string,
): string {
  const fromPayload = String(payloadError || '').trim()
  if (fromPayload) return fromPayload
  if (status === 413) {
    return `${fallback} The photos or video were too large to send in one request (HTTP 413). Try again.`
  }
  if (status === 401 || status === 403) {
    return 'Studio access required. Sign in again, then try again.'
  }
  if (status === 502 || status === 504) {
    return `${fallback} The server timed out (HTTP ${status}). Check your connection and try again.`
  }
  if (status > 0) return `${fallback} (HTTP ${status})`
  return fallback
}

export function studioNetworkErrorMessage(fallback: string): string {
  return `${fallback} Check your connection and try again.`
}

export async function readStudioResponse(
  response: Response,
  fallback: string,
): Promise<{ ok: boolean; status: number; payload: StudioJsonPayload; error: string }> {
  const payload = await readStudioJson(response)
  if (response.ok) return { ok: true, status: response.status, payload, error: '' }
  return {
    ok: false,
    status: response.status,
    payload,
    error: studioHttpErrorMessage(response.status, payload.error, fallback),
  }
}
