import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { resolveFfmpegBinary, runFfmpeg } from './ffmpeg-binary'

const POSTER_SEEK_SECONDS = '0.001'
const FFMPEG_TIMEOUT_MS = 20000

export async function extractVideoPosterJpeg(video: Buffer, filename = 'clip.mp4'): Promise<Buffer | null> {
  if (!video.byteLength) return null
  const binary = await resolveFfmpegBinary()
  if (!binary) return null

  const workDir = await mkdtemp(path.join(tmpdir(), 'lr-poster-'))
  const extension = path.extname(filename) || '.mp4'
  const inputPath = path.join(workDir, `clip${extension}`)
  const outputPath = path.join(workDir, 'poster.jpg')

  try {
    await writeFile(inputPath, video)
    await runFfmpeg(
      binary,
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-ss',
        POSTER_SEEK_SECONDS,
        '-i',
        inputPath,
        '-frames:v',
        '1',
        '-q:v',
        '3',
        outputPath,
      ],
      { timeoutMs: FFMPEG_TIMEOUT_MS, timeoutMessage: 'ffmpeg poster extract timed out' },
    )
    const jpeg = await readFile(outputPath)
    return jpeg.byteLength ? jpeg : null
  } catch {
    return null
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined)
  }
}

export function posterFilenameForVideo(filename?: string | null, id?: number | string | null): string {
  const base = String(filename || `clip-${id || 'video'}`)
    .replace(/\.[^.]+$/, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${base || 'clip'}-poster.jpg`
}
