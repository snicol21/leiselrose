export function promoteConfirmMessage(name: string): string {
  return `Are you sure you want to make ${name} a studio admin?`
}

export function demoteConfirmMessage(name: string): string {
  return `Demote ${name} to a regular client?`
}
