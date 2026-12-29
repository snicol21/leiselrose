import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { readFfmpegInfo, resolveFfmpegBinary, runFfmpeg } from './ffmpeg-binary'
import {
  RENDITION_CRF,
  RENDITION_MAX_FPS,
  RENDITION_MAX_LONG_EDGE,
} from './video-rendition'

const FFmpeg_TIMEOUT_MS = 45000

export type VideoProbe = {
  width: number
  height: number
  fps: number
  rotation: number
  colorPrimaries?: string
  colorTransfer?: string
  colorSpace?: string
  colorRange?: string
}

export type VideoRenditionResult = {
  buffer: Buffer
  width: number
  height: number
  filesize: number
}

function parseFps(info: string): number {
  const match = info.match(/([\d.]+)\s+fps/)
  const fps = match ? Number(match[1]) : 0
  return Number.isFinite(fps) ? fps : 0
}

function parseRotation(info: string): number {
  const match = info.match(/rotation of (-?[\d.]+) degrees/)
  const rotation = match ? Number(match[1]) : 0
  return Number.isFinite(rotation) ? rotation : 0
}

function parseSize(info: string): { width: number; height: number } | null {
  const match = info.match(/Video:.*?\s(\d{2,5})x(\d{2,5})/)
  if (!match) return null
  return { width: Number(match[1]), height: Number(match[2]) }
}

function parseColor(info: string): Pick<VideoProbe, 'colorPrimaries' | 'colorTransfer' | 'colorSpace' | 'colorRange'> {
  const packed = info.match(/yuv420p\(([^)]+)\)/)
  if (!packed?.[1]) return {}
  const parts = packed[1].split(',').map((part) => part.trim())
  const colorRange = parts.find((part) => part === 'tv' || part === 'pc')
  const colorToken = parts.find((part) => part.includes('/') || part.startsWith('bt') || part.startsWith('smpte'))
  if (!colorToken) return { colorRange }
  if (colorToken.includes('/')) {
    const [colorSpace, colorPrimaries, colorTransfer] = colorToken.split('/')
    return { colorRange, colorSpace, colorPrimaries, colorTransfer }
  }
  return {
    colorRange,
    colorSpace: colorToken,
    colorPrimaries: colorToken,
    colorTransfer: colorToken,
  }
}

export function parseFfmpegVideoProbe(info: string): VideoProbe | null {
  const size = parseSize(info)
  if (!size) return null
  return {
    ...size,
    fps: parseFps(info),
    rotation: parseRotation(info),
    ...parseColor(info),
  }
}

function colorArgs(probe: VideoProbe): string[] {
  const args: string[] = []
  if (probe.colorPrimaries) args.push('-color_primaries', probe.colorPrimaries)
  if (probe.colorTransfer) args.push('-color_trc', probe.colorTransfer)
  if (probe.colorSpace) args.push('-colorspace', probe.colorSpace)
  if (probe.colorRange) args.push('-color_range', probe.colorRange)
  return args
}

export function renditionScaleFilter(probe?: VideoProbe | null): string {
  const scale = `scale=w='if(gt(max(iw,ih),${RENDITION_MAX_LONG_EDGE}),if(gte(iw,ih),${RENDITION_MAX_LONG_EDGE},-2),iw)':h='if(gt(max(iw,ih),${RENDITION_MAX_LONG_EDGE}),if(gt(ih,iw),${RENDITION_MAX_LONG_EDGE},-2),ih)',scale=trunc(iw/2)*2:trunc(ih/2)*2`
  if (probe && probe.fps > RENDITION_MAX_FPS) return `${scale},fps=${RENDITION_MAX_FPS}`
  return scale
}

export async function transcodeVideoRendition(
  video: Buffer,
  filename = 'clip.mp4',
): Promise<VideoRenditionResult | null> {
  if (!video.byteLength) return null
  const binary = await resolveFfmpegBinary()
  if (!binary) return null

  const workDir = await mkdtemp(path.join(tmpdir(), 'lr-rendition-'))
  const extension = path.extname(filename) || '.mp4'
  const inputPath = path.join(workDir, `clip${extension}`)
  const outputPath = path.join(workDir, 'rendition.mp4')

  try {
    await writeFile(inputPath, video)
    const probe = parseFfmpegVideoProbe(await readFfmpegInfo(binary, inputPath))
    await runFfmpeg(
      binary,
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-i',
        inputPath,
        '-map',
        '0:v:0',
        '-vf',
        renditionScaleFilter(probe),
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        String(RENDITION_CRF),
        '-pix_fmt',
        'yuv420p',
        ...colorArgs(probe || { width: 0, height: 0, fps: 0, rotation: 0 }),
        '-an',
        '-movflags',
        '+faststart',
        outputPath,
      ],
      { timeoutMs: FFmpeg_TIMEOUT_MS, timeoutMessage: 'ffmpeg rendition transcode timed out' },
    )
    const buffer = await readFile(outputPath)
    if (!buffer.byteLength) return null
    const outputProbe = parseFfmpegVideoProbe(await readFfmpegInfo(binary, outputPath))
    return {
      buffer,
      width: outputProbe?.width || 0,
      height: outputProbe?.height || 0,
      filesize: buffer.byteLength,
    }
  } catch {
    return null
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined)
  }
}
