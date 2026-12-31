import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ReceiptActions } from '../../src/components/ReceiptActions'
import { ReceiptVenmoPay } from '../../src/components/ReceiptVenmoPay'
import {
  dollarsInputToCents,
  isTipDollarDraft,
  venmoCheckoutCents,
  venmoPayNote,
  venmoPayUrl,
  venmoReceiptCheckout,
  venmoSetPayUrl,
} from '../../src/lib/venmo'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

function walkFiles(rel: string, files: string[] = []): string[] {
  const full = path.join(ROOT, rel)
  const stat = statSync(full)
  if (stat.isFile()) {
    files.push(rel)
    return files
  }
  for (const entry of readdirSync(full)) {
    walkFiles(path.join(rel, entry), files)
  }
  return files
}

const PUBLIC_PATHS = [
  'src/app/(frontend)/layout.tsx',
  'src/app/(frontend)/template.tsx',
  'src/app/(frontend)/(home)',
  'src/app/(frontend)/lookbook',
  'src/app/(frontend)/sets',
  'src/app/(frontend)/login',
  'src/app/(frontend)/privacy',
  'src/app/(frontend)/sms-policy',
  'src/app/(frontend)/terms',
  'src/app/(frontend)/legal',
  'src/app/(frontend)/refer',
  'src/app/(frontend)/invite',
  'src/app/(frontend)/my-nails',
  'src/components/SiteFooter.tsx',
  'src/components/SiteFooterClient.tsx',
  'src/components/SiteHeader.tsx',
  'src/components/SiteHeaderClient.tsx',
  'src/components/LookbookBrowser.tsx',
  'src/components/SetCard.tsx',
  'src/components/LoginForm.tsx',
  'src/components/ClientNailsBoard.tsx',
]

describe('venmoPayUrl', () => {
  it('builds a pay URL with two decimal dollars and an encoded note', () => {
    expect(
      venmoPayUrl({
        amountCents: 6500,
        note: 'Leisel Rose: Peach Glass Almonds',
      }),
    ).toBe(
      'https://venmo.com/Leisel-Nicol?txn=pay&amount=65.00&note=Leisel%20Rose%3A%20Peach%20Glass%20Almonds',
    )
    expect(venmoPayUrl({ amountCents: 6550, note: 'Tip & gloss' })).toContain('amount=65.50')
    expect(venmoPayUrl({ amountCents: 1 })).toContain('amount=0.01')
  })

  it('omits amount when it is missing, zero, or negative', () => {
    expect(venmoPayUrl({ note: 'Leisel Rose: Peach Glass Almonds' })).toBe(
      'https://venmo.com/Leisel-Nicol?txn=pay&note=Leisel%20Rose%3A%20Peach%20Glass%20Almonds',
    )
    expect(venmoPayUrl({ amountCents: 0, note: 'Leisel Rose' })).not.toContain('amount=')
    expect(venmoPayUrl({ amountCents: null })).toBe('https://venmo.com/Leisel-Nicol?txn=pay')
    expect(venmoPayUrl({ amountCents: -200 })).not.toContain('amount=')
  })
})

describe('venmo tip math', () => {
  it('parses whole and cent tip amounts and ignores invalid input', () => {
    expect(dollarsInputToCents('10')).toBe(1000)
    expect(dollarsInputToCents('4.5')).toBe(450)
    expect(dollarsInputToCents('4.50')).toBe(450)
    expect(dollarsInputToCents('$10')).toBe(1000)
    expect(dollarsInputToCents('4.555')).toBe(456)
    expect(dollarsInputToCents('')).toBe(0)
    expect(dollarsInputToCents('.')).toBe(0)
    expect(dollarsInputToCents('-2')).toBe(0)
    expect(dollarsInputToCents('abc')).toBe(0)
    expect(dollarsInputToCents('10 dollars')).toBe(0)
    expect(isTipDollarDraft('')).toBe(true)
    expect(isTipDollarDraft('10')).toBe(true)
    expect(isTipDollarDraft('10.')).toBe(true)
    expect(isTipDollarDraft('10.50')).toBe(true)
    expect(isTipDollarDraft('$10')).toBe(true)
    expect(isTipDollarDraft('10.555')).toBe(false)
    expect(isTipDollarDraft('abc')).toBe(false)
    expect(isTipDollarDraft('-2')).toBe(false)
    expect(venmoCheckoutCents(6500, 1000)).toBe(7500)
    expect(venmoCheckoutCents(6500, 0)).toBe(6500)
    expect(venmoCheckoutCents(0, 1000)).toBe(1000)
  })

  it('puts the tip in the Venmo note and total only when a tip is present', () => {
    expect(venmoPayNote('Peach Glass Almonds')).toBe('Leisel Rose: Peach Glass Almonds')
    expect(venmoPayNote('Peach Glass Almonds', 0)).toBe('Leisel Rose: Peach Glass Almonds')
    expect(venmoPayNote('Peach Glass Almonds', 975)).toBe(
      'Leisel Rose: Peach Glass Almonds (incl. $9.75 tip)',
    )
    expect(venmoPayNote('Peach Glass Almonds', 1000)).toBe(
      'Leisel Rose: Peach Glass Almonds (incl. $10 tip)',
    )

    const noTip = venmoReceiptCheckout({
      title: 'Peach Glass Almonds',
      priceCents: 6500,
      tipCents: 0,
    })
    expect(noTip.amountCents).toBe(6500)
    expect(noTip.url).toBe(venmoSetPayUrl('Peach Glass Almonds', 6500))
    expect(noTip.url).toContain('amount=65.00')
    expect(decodeURIComponent(noTip.url)).toContain('Leisel Rose: Peach Glass Almonds')
    expect(decodeURIComponent(noTip.url)).not.toContain('tip')

    const withTip = venmoReceiptCheckout({
      title: 'Peach Glass Almonds',
      priceCents: 6500,
      tipCents: 1300,
    })
    expect(withTip.amountCents).toBe(7800)
    expect(withTip.url).toContain('amount=78.00')
    expect(decodeURIComponent(withTip.url)).toContain(
      'Leisel Rose: Peach Glass Almonds (incl. $13 tip)',
    )
  })

  it('treats a custom amount as the payment when the receipt has no price', () => {
    const blank = venmoReceiptCheckout({
      title: 'Peach Glass Almonds',
      priceCents: 0,
      tipCents: 0,
    })
    expect(blank.amountCents).toBe(0)
    expect(blank.url).not.toContain('amount=')
    expect(decodeURIComponent(blank.url)).not.toContain('tip')

    const custom = venmoReceiptCheckout({
      title: 'Peach Glass Almonds',
      priceCents: 0,
      tipCents: 2000,
    })
    expect(custom.amountCents).toBe(2000)
    expect(custom.tipCents).toBe(0)
    expect(custom.url).toContain('amount=20.00')
    expect(decodeURIComponent(custom.url)).toBe(
      'https://venmo.com/Leisel-Nicol?txn=pay&amount=20.00&note=Leisel Rose: Peach Glass Almonds',
    )
  })
})

describe('receipt Venmo pay', () => {
  it('renders Pay with Venmo as the primary action and keeps share secondary', () => {
    const payHtml = renderToStaticMarkup(
      createElement(ReceiptVenmoPay, { title: 'Peach Glass Almonds', amountCents: 6500 }),
    )
    const shareHtml = renderToStaticMarkup(createElement(ReceiptActions, { title: 'Peach Glass Almonds' }))
    const receiptPage = read('src/app/(frontend)/receipt/[shareToken]/page.tsx')
    const tipSheet = read('src/components/VenmoTipSheet.tsx')

    expect(payHtml).toContain('Pay with Venmo')
    expect(payHtml).toContain('btn btn-primary')
    expect(shareHtml).toContain('Save or share this card')
    expect(shareHtml).toContain('btn btn-ghost')
    expect(shareHtml).not.toContain('btn-primary')
    expect(receiptPage).toContain('ReceiptVenmoPay')
    expect(receiptPage).toContain('@{VENMO_HANDLE}')
    expect(receiptPage).toContain('VENMO_HANDLE')
    expect(tipSheet).toContain('Continue to Venmo')
    expect(tipSheet).toContain('<label htmlFor={tipId}>Add a tip</label>')
    expect(tipSheet).not.toContain('Add a tip (optional)')
    expect(tipSheet.toLowerCase()).not.toContain('optional')
    expect(tipSheet).toContain('<span className={styles.tipPrefix} aria-hidden="true">$</span>')
    expect(tipSheet).toContain('e.g. $10')
    expect(tipSheet).toContain('inputMode="decimal"')
    expect(tipSheet).toContain('dollarsInputToCents')
    expect(tipSheet).toContain('venmoReceiptCheckout')
    expect(tipSheet).not.toContain('No tip')
    expect(tipSheet).not.toContain('VENMO_TIP_PERCENTS')
    expect(tipSheet).not.toContain('{percent}%')
    expect(tipSheet).not.toContain('percentTipCents')
    expect(read('src/lib/venmo.ts')).not.toContain('VENMO_TIP_PERCENTS')
    expect(read('src/lib/venmo.ts')).not.toContain('percentTipCents')
  })
})

describe('Studio Venmo QR', () => {
  it('offers a staff QR on set detail and client history for priced sets', () => {
    const setDetail = read('src/app/(frontend)/studio/sets/[id]/page.tsx')
    const clientHistory = read('src/app/(frontend)/studio/clients/[id]/(history)/page.tsx')
    const historyCard = read('src/components/StudioClientSetCard.tsx')
    const qrButton = read('src/components/VenmoQrButton.tsx')
    const qrSheet = read('src/components/VenmoQrSheet.tsx')

    expect(setDetail).toContain('VenmoQrButton')
    expect(clientHistory).toContain('StudioClientSetCard')
    expect(historyCard).toContain('VenmoQrButton')
    expect(qrButton).toContain('Venmo QR')
    expect(qrButton).toContain('ActionIcon name="qr"')
    expect(qrSheet).toContain('venmoSetPayUrl')
    expect(qrSheet).toContain("import('qrcode')")
    expect(qrSheet).not.toContain('chart.googleapis.com')
    expect(qrSheet).not.toContain('qrserver.com')
  })
})

describe('Venmo handle privacy', () => {
  it('keeps the Venmo handle off public pages, login, legal, and the footer', () => {
    const files = PUBLIC_PATHS.flatMap((rel) => walkFiles(rel)).filter((rel) =>
      /\.(ts|tsx|css)$/.test(rel),
    )
    expect(files.length).toBeGreaterThan(10)
    for (const rel of files) {
      const source = read(rel)
      expect(source, rel).not.toContain('Leisel-Nicol')
      expect(source, rel).not.toContain('VENMO_HANDLE')
      expect(source, rel).not.toContain('@/lib/venmo')
      expect(source, rel).not.toContain('venmoPayUrl')
    }
  })
})
