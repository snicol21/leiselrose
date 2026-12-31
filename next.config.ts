import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'
import { pwaConfigHeaders } from './src/lib/pwa-cache-headers'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  skipProxyUrlNormalize: true,
  serverExternalPackages: ['sharp', 'ffmpeg-static'],
  outputFileTracingIncludes: {
    '/api/studio/media/placeholders': ['./node_modules/ffmpeg-static/**/*'],
    '/api/studio/media/renditions': ['./node_modules/ffmpeg-static/**/*'],
    '/api/cron/media-derivatives': ['./node_modules/ffmpeg-static/**/*'],
    '/api/studio/sets': ['./node_modules/ffmpeg-static/**/*'],
    '/api/studio/sets/[id]/photos': ['./node_modules/ffmpeg-static/**/*'],
    '/admin/[[...segments]]': ['./node_modules/ffmpeg-static/**/*'],
  },
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
  async headers() {
    return pwaConfigHeaders()
  },
  async redirects() {
    return [
      { source: '/legal', destination: '/privacy', permanent: true },
      { source: '/privacy-policy', destination: '/privacy', permanent: true },
      { source: '/sms-terms', destination: '/sms-policy', permanent: true },
      { source: '/sms', destination: '/sms-policy', permanent: true },
    ]
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
