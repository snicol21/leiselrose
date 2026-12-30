import type { Metadata, Viewport } from 'next'
import { Allura, Fraunces, Outfit } from 'next/font/google'
import { Suspense } from 'react'
import { BackBreadcrumbPathMemory } from '@/components/BackBreadcrumbPathMemory'
import { BackToTop } from '@/components/BackToTop'
import { FloatingBack } from '@/components/FloatingBack'
import { HomeScreenTipGate } from '@/components/HomeScreenTipGate'
import { ChunkLoadRecovery } from '@/components/ChunkLoadRecovery'
import { FixedChromeSync } from '@/components/FixedChromeSync'
import { IosResumeRepaint } from '@/components/IosResumeRepaint'
import { AppLaunchLoader, AppLaunchScript } from '@/components/AppLaunchLoader'
import { RoseLoader } from '@/components/RoseLoader'
import { LoadingHold } from '@/components/LoadingHold'
import { LogoPlayScript } from '@/components/LogoPlayScript'
import { NavigationSkeleton } from '@/components/NavigationSkeleton'
import { OfflineBanner } from '@/components/OfflineBanner'
import { PwaStandaloneScript } from '@/components/PwaStandaloneScript'
import { RoutePaintRecovery } from '@/components/RoutePaintRecovery'
import { RouteProgress } from '@/components/RouteProgress'
import { SafeAreaInsets } from '@/components/SafeAreaInsets'
import { ScrollToTopOnRouteChange } from '@/components/ScrollToTopOnRouteChange'
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister'
import { ToastProvider } from '@/components/ToastProvider'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { StudioNav } from '@/components/StudioNav'
import { appleStartupImages } from '@/lib/apple-startup-images'
import { metadataBaseUrl, SITE_DESCRIPTION, SITE_NAME } from '@/lib/site'
import './globals.css'
import '@/components/transitions.css'

const display = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
  adjustFontFallback: true,
})

const sans = Outfit({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
  adjustFontFallback: true,
})

const script = Allura({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-script',
  display: 'swap',
  adjustFontFallback: true,
})

export const metadata: Metadata = {
  metadataBase: metadataBaseUrl(),
  title: {
    default: 'Leisel Rose · Nail Art Studio',
    template: '%s · Leisel Rose',
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: 'black-translucent',
    startupImage: appleStartupImages(),
  },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: 'Leisel Rose · Nail Art Studio',
    description: SITE_DESCRIPTION,
    url: '/',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Leisel Rose · Nail Art Studio',
    description: SITE_DESCRIPTION,
  },
  other: {
    'apple-mobile-web-app-capable': 'yes',
  },
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0B0A0C',
  colorScheme: 'dark',
}

export default function FrontendLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${display.variable} ${sans.variable} ${script.variable}`}
      style={{ backgroundColor: '#0B0A0C', colorScheme: 'dark' }}
      suppressHydrationWarning
    >
      <head>
        <LogoPlayScript />
        <AppLaunchScript />
      </head>
      <body style={{ backgroundColor: '#0B0A0C' }}>
        <PwaStandaloneScript />
        <div className="app-launch-loader app-launch-loader-boot" aria-hidden="true">
          <img
            className="app-launch-splash"
            src="/splash/apple-splash-1170x2532.png"
            alt=""
            width={1170}
            height={2532}
            decoding="sync"
            fetchPriority="high"
          />
          <div className="app-launch-rose">
            <RoseLoader label="Opening Leisel Rose" />
          </div>
        </div>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var splash=getComputedStyle(document.documentElement).getPropertyValue('--app-launch-splash').trim();var img=document.querySelector('.app-launch-splash');if(img&&splash.indexOf('url(')===0){img.src=splash.slice(4,-1).replace(/^[\"']|[\"']$/g,'')}}catch(e){}",
          }}
        />
        <AppLaunchLoader />
        <LoadingHold />
        <Suspense fallback={null}>
          <RouteProgress />
        </Suspense>
        <ScrollToTopOnRouteChange />
        <IosResumeRepaint />
        <RoutePaintRecovery />
        <ChunkLoadRecovery />
        <ServiceWorkerRegister />
        <OfflineBanner />
        <Suspense fallback={null}>
          <NavigationSkeleton />
        </Suspense>
        <ToastProvider>
          <a className="skip-link" href="#main">
            Skip to content
          </a>
          <div className="site-shell">
            <SiteHeader />
            <div className="site-scroll" data-scroll-root="">
              <div className="scroll-markers" aria-hidden="true">
                <div data-scroll-marker="header" />
                <div data-scroll-marker="top" />
              </div>
              <main id="main" className="site-main wrap" tabIndex={-1}>
                {children}
              </main>
              <SiteFooter />
            </div>
            <StudioNav />
            <BackToTop />
            <FloatingBack />
            <BackBreadcrumbPathMemory />
            <HomeScreenTipGate />
          </div>
        </ToastProvider>
        <SafeAreaInsets />
        <FixedChromeSync />
      </body>
    </html>
  )
}
