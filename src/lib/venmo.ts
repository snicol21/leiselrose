export const VENMO_HANDLE = 'Leisel-Nicol'

export function venmoPriceCents(amountCents?: number | null): number {
  const cents = amountCents == null ? 0 : Math.round(Number(amountCents))
  if (!Number.isFinite(cents) || cents <= 0) return 0
  return cents
}

export function isTipDollarDraft(value: string): boolean {
  return value === '' || /^\$?\d*(?:\.\d{0,2})?$/.test(value)
}

export function dollarsInputToCents(value: string | number | null | undefined): number {
  if (value == null || value === '') return 0
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return 0
    return Math.round(value * 100)
  }
  const trimmed = String(value).trim().replace(/^\$/, '').trim()
  if (!trimmed || trimmed === '.') return 0
  if (!/^\d+(\.\d+)?$/.test(trimmed) && !/^\.\d+$/.test(trimmed)) return 0
  const amount = Number(trimmed)
  if (!Number.isFinite(amount) || amount <= 0) return 0
  return Math.round(amount * 100)
}

export function venmoCheckoutCents(
  priceCents?: number | null,
  tipCents?: number | null,
): number {
  return venmoPriceCents(priceCents) + venmoPriceCents(tipCents)
}

function formatNoteMoney(cents: number): string {
  const safe = venmoPriceCents(cents)
  if (!safe) return '$0'
  if (safe % 100 === 0) return `$${safe / 100}`
  return `$${(safe / 100).toFixed(2)}`
}

export function venmoPayNote(setTitle: string, tipCents?: number | null): string {
  const title = setTitle.trim()
  const base = title ? `Leisel Rose: ${title}` : 'Leisel Rose'
  const tip = venmoPriceCents(tipCents)
  if (!tip) return base
  return `${base} (incl. ${formatNoteMoney(tip)} tip)`
}

export function venmoPayUrl({
  amountCents,
  note,
}: {
  amountCents?: number | null
  note?: string | null
} = {}): string {
  const params = ['txn=pay']
  const cents = venmoPriceCents(amountCents)
  if (cents > 0) {
    params.push(`amount=${(cents / 100).toFixed(2)}`)
  }
  const noteText = String(note || '').trim()
  if (noteText) {
    params.push(`note=${encodeURIComponent(noteText)}`)
  }
  return `https://venmo.com/${VENMO_HANDLE}?${params.join('&')}`
}

export function venmoSetPayUrl(
  setTitle: string,
  amountCents?: number | null,
  tipCents?: number | null,
): string {
  const tip = venmoPriceCents(tipCents)
  return venmoPayUrl({
    amountCents: venmoCheckoutCents(amountCents, tip),
    note: venmoPayNote(setTitle, tip),
  })
}

export function venmoReceiptCheckout({
  title,
  priceCents,
  tipCents,
}: {
  title: string
  priceCents?: number | null
  tipCents?: number | null
}): {
  amountCents: number
  tipCents: number
  note: string
  url: string
} {
  const price = venmoPriceCents(priceCents)
  const extra = venmoPriceCents(tipCents)
  if (!price) {
    const note = venmoPayNote(title)
    return {
      amountCents: extra,
      tipCents: 0,
      note,
      url: venmoPayUrl({ amountCents: extra, note }),
    }
  }
  const note = venmoPayNote(title, extra)
  const amountCents = venmoCheckoutCents(price, extra)
  return {
    amountCents,
    tipCents: extra,
    note,
    url: venmoPayUrl({ amountCents, note }),
  }
}
