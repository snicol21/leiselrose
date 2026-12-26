export type NamedPerson = {
  firstName?: string | null
  lastName?: string | null
  displayName?: string | null
  name?: string | null
}

export type SplitPersonName = {
  firstName: string
  lastName: string | null
}

const ELLE_JAE_LONG = 'elle jae long'

function collapseWhitespace(value: string | null | undefined): string {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
}

function legacyFullName(user: NamedPerson | null | undefined): string {
  return collapseWhitespace(user?.displayName || user?.name)
}

export function composeFullName(
  firstName: string | null | undefined,
  lastName?: string | null,
): string {
  return [collapseWhitespace(firstName), collapseWhitespace(lastName)].filter(Boolean).join(' ')
}

export function splitDisplayName(displayName: string | null | undefined): SplitPersonName {
  const trimmed = collapseWhitespace(displayName)
  if (!trimmed) return { firstName: '', lastName: null }

  if (trimmed.toLowerCase() === ELLE_JAE_LONG) {
    return { firstName: 'Elle Jae', lastName: 'Long' }
  }

  const parts = trimmed.split(' ')
  if (parts.length === 1) {
    return { firstName: parts[0] || '', lastName: null }
  }

  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1] || null,
  }
}

export function getFirstName(user: NamedPerson | null | undefined): string {
  const first = collapseWhitespace(user?.firstName)
  if (first) return first
  const full = legacyFullName(user)
  if (!full) return ''
  return full.split(' ')[0] || ''
}

export function getFullName(user: NamedPerson | null | undefined): string {
  const first = collapseWhitespace(user?.firstName)
  if (first) return composeFullName(first, user?.lastName)
  return legacyFullName(user)
}

export function greetingFirstName(user: NamedPerson | null | undefined): string {
  return getFirstName(user) || 'friend'
}

export function nameFormDefaults(user: NamedPerson | null | undefined): SplitPersonName {
  const first = collapseWhitespace(user?.firstName)
  if (first) {
    const last = collapseWhitespace(user?.lastName)
    return { firstName: first, lastName: last || null }
  }
  return splitDisplayName(legacyFullName(user))
}

export function parsePersonNameInput(input: {
  firstName?: unknown
  lastName?: unknown
  displayName?: unknown
  name?: unknown
}): SplitPersonName & { displayName: string } | { error: string } {
  let firstName = collapseWhitespace(typeof input.firstName === 'string' ? input.firstName : '')
  let lastName = collapseWhitespace(typeof input.lastName === 'string' ? input.lastName : '')
  const legacy = collapseWhitespace(
    typeof input.displayName === 'string'
      ? input.displayName
      : typeof input.name === 'string'
        ? input.name
        : '',
  )

  if (!firstName && legacy) {
    const split = splitDisplayName(legacy)
    firstName = split.firstName
    if (!lastName) lastName = split.lastName || ''
  }

  if (!firstName) return { error: 'First name is required.' }

  return {
    firstName,
    lastName: lastName || null,
    displayName: composeFullName(firstName, lastName),
  }
}

export function syncUserNameFields<T extends Record<string, unknown>>(
  data: T | undefined,
  originalDoc?: NamedPerson | null,
): T | undefined {
  if (!data) return data
  const fields = data as Record<string, unknown>

  const hasFirst = Object.prototype.hasOwnProperty.call(fields, 'firstName')
  const hasLast = Object.prototype.hasOwnProperty.call(fields, 'lastName')
  const hasDisplay =
    Object.prototype.hasOwnProperty.call(fields, 'displayName') ||
    Object.prototype.hasOwnProperty.call(fields, 'name')

  const incomingFirst = collapseWhitespace(
    hasFirst ? String(fields.firstName ?? '') : String(originalDoc?.firstName ?? ''),
  )
  const incomingLast = collapseWhitespace(
    hasLast ? String(fields.lastName ?? '') : String(originalDoc?.lastName ?? ''),
  )
  const incomingDisplay = collapseWhitespace(
    hasDisplay
      ? String((fields.displayName ?? fields.name ?? '') as string)
      : String(originalDoc?.displayName || originalDoc?.name || ''),
  )

  if (incomingFirst) {
    fields.firstName = incomingFirst
    fields.lastName = incomingLast || null
    fields.displayName = composeFullName(incomingFirst, incomingLast)
    return data
  }

  if (incomingDisplay) {
    const split = splitDisplayName(incomingDisplay)
    const lastName = incomingLast || split.lastName
    fields.firstName = split.firstName
    fields.lastName = lastName || null
    fields.displayName = composeFullName(split.firstName, lastName) || incomingDisplay
  }

  return data
}
