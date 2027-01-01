import { stat } from 'node:fs/promises'
import path from 'node:path'
import { sanitizeMediaFilename, vercelBlobObjectUrl, vercelBlobPublicBaseUrl } from './media-filename'

const LOCAL_MEDIA_DIR = path.resolve(process.cwd(), 'media')
const existenceCache = new Map<string, boolean>()

function localFilePath(filename: string): string | null {
  const resolved = path.resolve(LOCAL_MEDIA_DIR, filename)
  if (!resolved.startsWith(LOCAL_MEDIA_DIR + path.sep)) return null
  return resolved
}

async function localMediaExists(filename: string): Promise<boolean> {
  const filePath = localFilePath(filename)
  if (!filePath) return false
  try {
    const info = await stat(filePath)
    return info.isFile() && info.size > 0
  } catch {
    return false
  }
}

async function blobMediaExists(filename: string): Promise<boolean | null> {
  const baseUrl = vercelBlobPublicBaseUrl(process.env.BLOB_READ_WRITE_TOKEN)
  if (!baseUrl) return null
  try {
    const head = await fetch(vercelBlobObjectUrl(baseUrl, filename), { method: 'HEAD' })
    return head.ok
  } catch {
    return false
  }
}

export async function mediaFileExists(filename?: string | null): Promise<boolean> {
  const safe = sanitizeMediaFilename(filename)
  if (!safe) return false
  if (existenceCache.get(safe) === true) return true
  const local = await localMediaExists(safe)
  if (local) {
    existenceCache.set(safe, true)
    return true
  }
  const blob = await blobMediaExists(safe)
  const exists = blob === true
  if (exists) existenceCache.set(safe, true)
  return exists
}

export function resetMediaFileExistsCacheForTests() {
  existenceCache.clear()
}
