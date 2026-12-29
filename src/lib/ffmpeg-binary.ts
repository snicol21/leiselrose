import { spawn } from 'node:child_process'
import { access } from 'node:fs/promises'

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath)
    return true
  } catch {
    return false
  }
}

export async function resolveFfmpegBinary(): Promise<string | null> {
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

function collectFfmpegStderr(
  binary: string,
  args: string[],
  timeoutMs: number,
  timeoutMessage: string,
): Promise<{ code: number | null; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new Error(timeoutMessage))
    }, timeoutMs)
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
      resolve({ code, stderr })
    })
  })
}

export async function runFfmpeg(
  binary: string,
  args: string[],
  options?: { timeoutMs?: number; timeoutMessage?: string },
): Promise<void> {
  const result = await collectFfmpegStderr(
    binary,
    args,
    options?.timeoutMs ?? 20000,
    options?.timeoutMessage || 'ffmpeg timed out',
  )
  if (result.code !== 0) {
    throw new Error(result.stderr.trim() || `ffmpeg exited with ${result.code}`)
  }
}

export async function readFfmpegInfo(binary: string, inputPath: string, timeoutMs = 15000): Promise<string> {
  const result = await collectFfmpegStderr(
    binary,
    ['-hide_banner', '-i', inputPath],
    timeoutMs,
    'ffmpeg probe timed out',
  )
  return result.stderr
}
