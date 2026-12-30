import { upload } from '@vercel/blob/client'
import { isVideoFile, mimeTypeFromUpload } from './media'
import {
  STUDIO_BLOB_UPLOAD_PATH,
  studioBlobPathname,
  type StudioDirectMediaRef,
} from './studio-blob'
import { studioHttpErrorMessage, studioNetworkErrorMessage } from './studio-http'
import { captureVideoPosterFile } from './video-poster'

export async function studioDirectUploadAvailable(): Promise<boolean> {
  const response = await fetch(STUDIO_BLOB_UPLOAD_PATH, {
    method: 'GET',
    credentials: 'include',
  })
  if (response.status === 401 || response.status === 403) {
    throw new Error('Studio access required. Sign in again, then try again.')
  }
  if (!response.ok) {
    throw new Error('Could not start the photo upload. Try again.')
  }
  const payload = (await response.json().catch(() => ({}))) as { enabled?: boolean }
  return Boolean(payload.enabled)
}

async function uploadStudioBlobFile(
  file: File,
  label: string,
  onByteProgress?: (ratio: number) => void,
): Promise<StudioDirectMediaRef> {
  const mimeType = mimeTypeFromUpload(file) || file.type || 'application/octet-stream'
  const pathname = studioBlobPathname(file, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
  try {
    const blob = await upload(pathname, file, {
      access: 'public',
      handleUploadUrl: STUDIO_BLOB_UPLOAD_PATH,
      contentType: mimeType,
      multipart: file.size > 8 * 1024 * 1024,
      clientPayload: JSON.stringify({
        filename: file.name || pathname.split('/').pop() || 'upload',
        mimeType,
        size: file.size,
      }),
      onUploadProgress: ({ loaded, total }) => {
        if (!total) return
        onByteProgress?.(Math.min(1, Math.max(0, loaded / total)))
      },
    })
    return {
      url: blob.url,
      pathname: blob.pathname,
      filename: file.name || blob.pathname.split('/').pop() || 'upload',
      mimeType,
      size: file.size,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message) throw new Error(`${label} ${message}`.trim())
    throw new Error(studioNetworkErrorMessage(`${label} failed.`))
  }
}

export async function uploadStudioMediaDirect(
  files: File[],
  onProgress?: (message: string, ratio?: number) => void,
): Promise<StudioDirectMediaRef[]> {
  const uploaded: StudioDirectMediaRef[] = []
  for (const [index, file] of files.entries()) {
    const noun = isVideoFile(file) ? 'clip' : 'photo'
    onProgress?.(`Uploading ${noun} ${index + 1} of ${files.length}...`, index / files.length)
    const media = await uploadStudioBlobFile(
      file,
      `Could not upload ${noun} ${index + 1} of ${files.length}.`,
      (fileRatio) => {
        onProgress?.(
          `Uploading ${noun} ${index + 1} of ${files.length}...`,
          (index + fileRatio) / files.length,
        )
      },
    )
    let poster: StudioDirectMediaRef | null = null
    if (isVideoFile(file)) {
      const posterFile = await captureVideoPosterFile(file)
      if (posterFile) {
        onProgress?.(`Uploading clip preview ${index + 1} of ${files.length}...`, (index + 0.85) / files.length)
        poster = await uploadStudioBlobFile(
          posterFile,
          `Could not upload the preview for clip ${index + 1} of ${files.length}.`,
          (fileRatio) => {
            onProgress?.(
              `Uploading clip preview ${index + 1} of ${files.length}...`,
              (index + 0.85 + fileRatio * 0.15) / files.length,
            )
          },
        )
      }
    }
    uploaded.push({ ...media, poster })
    onProgress?.(`Uploading ${noun} ${index + 1} of ${files.length}...`, (index + 1) / files.length)
  }
  return uploaded
}

export function studioDirectUploadError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message
  return studioHttpErrorMessage(0, undefined, studioNetworkErrorMessage(fallback))
}
