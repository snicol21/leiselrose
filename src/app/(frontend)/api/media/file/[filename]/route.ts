import { serveMediaFile } from '@/lib/serve-media-file'

export const maxDuration = 60

export async function GET(request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params
  return serveMediaFile(request, filename)
}

export async function HEAD(request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params
  return serveMediaFile(request, filename)
}
