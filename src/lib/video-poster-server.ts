import { spawn } from 'node:child_process'
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const POSTER_SEEK_SECONDS = '0.001'
const FFMPEG_TIMEOUT_MS = 20000

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath)
    return true
  } catch {
    return false
  }
}

async function resolveFfmpegBinary(): Promise<string | null> {
  const fromEnv = process.env.FFMPEG_PATH?.trim()
  if (fromEnv && (await fileExists(fromEnv))) return fromEnv

  try {
    const imported = await import('ffmpeg-static')
    const staticPath = typeof imported.default === 'string' ? imported.default : null
    if (staticPath && (await fileExists(staticPath))) return staticPath
  } catch {
    // Fall through to a system ffmpeg when the static binary is unavailable.
  }

  return 'ffmpeg'
}

function runFfmpeg(binary: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new Error('ffmpeg poster extract timed out'))
    }, FFMPEG_TIMEOUT_MS)
    let stderr = ''
    child.stderr?.on('data', (chunk) => {
      stderr += String(chunk)
    })
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(new Error(stderr.trim() || `ffmpeg exited with ${code}`))
    })
  })
}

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
    await runFfmpeg(binary, [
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
    ])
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
