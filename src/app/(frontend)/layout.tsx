import type { Metadata, Viewport } from 'next'
import { Allura, Fraunces, Outfit } from 'next/font/google'
import { cookies, headers } from 'next/headers'
import { Suspense } from 'react'
import { BackBreadcrumbPathMemory } from '@/components/BackBreadcrumbPathMemory'
import { BackToTop } from '@/components/BackToTop'
import { FloatingBack } from '@/components/FloatingBack'
import { HomeScreenTipGate } from '@/components/HomeScreenTipGate'
import { BuildSkewRecovery } from '@/components/BuildSkewRecovery'
import { ChunkLoadRecovery } from '@/components/ChunkLoadRecovery'
import { FixedChromeSync } from '@/components/FixedChromeSync'
import { IosResumeRepaint } from '@/components/IosResumeRepaint'
import { AppLaunchLoader } from '@/components/AppLaunchLoader'
import { CriticalLaunchHead } from '@/components/CriticalLaunchHead'
import { LaunchBloom } from '@/components/LaunchBloom'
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
import { StudioAppShellSync } from '@/components/StudioAppShellSync'
import { StudioFieldScroll } from '@/components/StudioFieldScroll'
import { ToastProvider } from '@/components/ToastProvider'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { StudioNav } from '@/components/StudioNav'
import { APP_BUILD_META_NAME, APP_BUILD_TEST_COOKIE, APP_BUILD_TEST_HEADER } from '@/lib/app-build'
import { resolveAppBuildId } from '@/lib/app-build-id'
import { getCurrentUser } from '@/lib/auth'
import { appleStartupImages } from '@/lib/apple-startup-images'
import { metadataBaseUrl, SITE_DESCRIPTION, SITE_NAME } from '@/lib/site'
import { STUDIO_PATHNAME_HEADER, studioAppShellClassName } from '@/lib/studio-app-shell'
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
}

export default async function FrontendLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  const headerStore = await headers()
  const cookieStore = await cookies()
  const buildId = resolveAppBuildId(
    headerStore.get(APP_BUILD_TEST_HEADER) || cookieStore.get(APP_BUILD_TEST_COOKIE)?.value,
  )
  const initialUser =
    user?.role === 'admin' || user?.role === 'co_admin' || user?.role === 'client'
      ? { role: user.role }
      : null
  const pathname = headerStore.get(STUDIO_PATHNAME_HEADER)
  const studioShellClass = studioAppShellClassName(pathname)
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${display.variable} ${sans.variable} ${script.variable}${studioShellClass ? ` ${studioShellClass}` : ''}`}
      style={{ backgroundColor: '#0B0A0C', colorScheme: 'dark' }}
      suppressHydrationWarning
    >
      <head>
        <CriticalLaunchHead />
        <meta name={APP_BUILD_META_NAME} content={buildId} />
        <LogoPlayScript />
      </head>
      <body style={{ backgroundColor: '#0B0A0C', colorScheme: 'dark' }}>
        <PwaStandaloneScript />
        <div
          className="app-launch-loader app-launch-loader-boot"
          aria-hidden="true"
          style={{
            backgroundColor: '#0B0A0C',
            backgroundImage: 'none',
          }}
        >
          <div className="app-launch-rose">
            <LaunchBloom label="Opening Leisel Rose" />
          </div>
        </div>
        <AppLaunchLoader />
        <LoadingHold />
        <Suspense fallback={null}>
          <RouteProgress />
        </Suspense>
        <StudioAppShellSync />
        <StudioFieldScroll />
        <ScrollToTopOnRouteChange />
        <IosResumeRepaint />
        <RoutePaintRecovery />
        <ChunkLoadRecovery />
        <BuildSkewRecovery />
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
            <SiteHeader initialUser={initialUser} />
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
