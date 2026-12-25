import type { Metadata } from 'next'
import Link from 'next/link'
import '@/components/public-ux.css'

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This Leisel Rose page could not be found. Browse the lookbook for finished sets.',
}

export default function NotFound() {
  return (
    <div className="status-page panel">
      <p className="kicker">Page not found</p>
      <h1 className="page-title">This page is not here</h1>
      <p className="lede">
        The set or page you were looking for is missing. Head back to the lookbook to browse finished
        Leisel Rose nails.
      </p>
      <div className="hero-actions">
        <Link className="btn btn-primary" href="/lookbook">
          Browse the lookbook
        </Link>
      </div>
    </div>
  )
}
