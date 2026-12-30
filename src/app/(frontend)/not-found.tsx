import type { Metadata } from 'next'
import Link from 'next/link'
import { ChippedNailSketch } from '@/components/ChippedNailSketch'
import '@/components/public-ux.css'

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This Leisel Rose page could not be found. Browse the lookbook for finished sets.',
}

export default function NotFound() {
  return (
    <div className="status-page panel">
      <ChippedNailSketch />
      <p className="kicker">Page not found</p>
      <h1 className="page-title">Oops, this one chipped</h1>
      <p className="lede">We couldn&apos;t find that page.</p>
      <div className="hero-actions">
        <Link className="btn btn-primary" href="/lookbook">
          Browse the lookbook
        </Link>
      </div>
    </div>
  )
}
