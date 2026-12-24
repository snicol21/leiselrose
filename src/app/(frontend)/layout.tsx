import type { Metadata } from 'next'
import { Fraunces, Outfit } from 'next/font/google'
import { SiteHeader } from '@/components/SiteHeader'
import './globals.css'

const display = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
})

const sans = Outfit({
  subsets: ['latin'],
  variable: '--font-sans',
})

export const metadata: Metadata = {
  title: {
    default: 'Leisel Rose · Nail Art Studio',
    template: '%s · Leisel Rose',
  },
  description:
    'Leisel Rose is an invite-only nail art studio. Browse the public lookbook of finished sets, shapes, and glossy color stories.',
  icons: {
    icon: '/favicon.svg',
    apple: '/favicon.svg',
  },
}

export default function FrontendLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <div className="site-shell">
          <SiteHeader />
          <main className="site-main wrap">{children}</main>
          <footer className="site-footer">
            Leisel Rose · invite-only nail art studio · leiselrose.com
          </footer>
        </div>
      </body>
    </html>
  )
}
