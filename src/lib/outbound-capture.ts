import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { canCaptureOutbound, INTEGRATION_TEST_DIR } from './test-mode'

export type OutboundChannel = 'sms' | 'email'

export type OutboundCapture = {
  channel: OutboundChannel
  to: string
  kind: string
  body: string
  subject?: string
  code?: string
  mediaUrl?: string
  capturedAt: string
}

const memory: OutboundCapture[] = []

function captureDir(): string {
  return path.resolve(process.cwd(), INTEGRATION_TEST_DIR)
}

function captureFile(): string {
  return path.join(captureDir(), 'outbound.jsonl')
}

function extractCode(body: string): string | undefined {
  const match = body.match(/\b(\d{6})\b/)
  return match?.[1]
}

export function resetOutboundCapture(): void {
  memory.length = 0
  if (!canCaptureOutbound()) return
  mkdirSync(captureDir(), { recursive: true })
  writeFileSync(captureFile(), '')
}

export function captureOutbound(entry: Omit<OutboundCapture, 'capturedAt' | 'code'> & { code?: string }): void {
  if (!canCaptureOutbound()) return
  const record: OutboundCapture = {
    ...entry,
    code: entry.code || extractCode(entry.body),
    capturedAt: new Date().toISOString(),
  }
  memory.push(record)
  mkdirSync(captureDir(), { recursive: true })
  appendFileSync(captureFile(), `${JSON.stringify(record)}\n`)
}

export function readOutboundCaptures(): OutboundCapture[] {
  const file = captureFile()
  if (existsSync(file)) {
    return readFileSync(file, 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => JSON.parse(line) as OutboundCapture)
  }
  return [...memory]
}

export function latestOutboundCapture(opts: {
  channel?: OutboundChannel
  to?: string
  kind?: string
}): OutboundCapture | null {
  const to = opts.to?.trim().toLowerCase()
  const rows = readOutboundCaptures().filter((row) => {
    if (opts.channel && row.channel !== opts.channel) return false
    if (opts.kind && row.kind !== opts.kind) return false
    if (to && row.to.trim().toLowerCase() !== to) return false
    return true
  })
  return rows.at(-1) || null
}

export function latestCapturedLoginCode(to: string): string | null {
  const sms = latestOutboundCapture({ channel: 'sms', to, kind: 'login' })
  if (sms?.code) return sms.code
  const email = latestOutboundCapture({ channel: 'email', to, kind: 'login' })
  return email?.code || null
}
