'use client'

import { useState } from 'react'

export function ReceiptActions({ title }: { title: string }) {
  const [copied, setCopied] = useState(false)

  async function share() {
    const url = window.location.href
    if (navigator.share) {
      await navigator.share({ title, url, text: `${title} · Leisel Rose` })
      return
    }
    await navigator.clipboard.writeText(url)
    setCopied(true)
  }

  return (
    <div className="receipt-actions">
      <button className="btn btn-primary" type="button" onClick={() => share().catch(() => undefined)}>
        {copied ? 'Link copied' : 'Save or share this card'}
      </button>
    </div>
  )
}
