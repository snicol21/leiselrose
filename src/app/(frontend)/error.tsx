'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import '@/components/public-ux.css'

export default function Error({
  error,
  retry,
  reset,
}: {
  error: unknown
  retry?: () => void
  reset?: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="status-page panel">
      <p className="kicker">Something went wrong</p>
      <h1 className="page-title">We hit a snag</h1>
      <p className="lede">
        Give it another try, or browse the lookbook while we get things back on track.
      </p>
      <div className="hero-actions">
        <button className="btn btn-primary" type="button" onClick={() => (retry ?? reset)?.()}>
          Try again
        </button>
        <Link className="btn btn-ghost" href="/lookbook">
          Browse the lookbook
        </Link>
      </div>
    </div>
  )
}
