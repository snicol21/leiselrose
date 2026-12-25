export function studioActivityHref(item: { id: string; kind?: string; href?: string | null }): string | null {
  if (item.href) return item.href

  const clientMatch = item.id.match(/^(?:client-added|invite-sent|client-signed-in)-(\d+)$/)
  if (clientMatch) return `/studio/clients/${clientMatch[1]}`

  const setMatch = item.id.match(/^set-saved-(\d+)$/)
  if (setMatch) return `/studio/sets/${setMatch[1]}`

  const appointmentMatch = item.id.match(/^(?:appointment-scheduled|appointment-completed|reminder-sent)-(\d+)$/)
  if (appointmentMatch) return '/studio/appointments'

  return null
}
