import { jsonError } from './http'

function cronSecret(): string {
  return process.env.CRON_SECRET?.trim() || ''
}

export function requireCronSecret(request: Request) {
  const secret = cronSecret()
  if (!secret) return jsonError('Cron is not configured.', 503)
  const header = request.headers.get('authorization') || ''
  if (header !== `Bearer ${secret}`) return jsonError('Cron access required.', 401)
  return null
}
