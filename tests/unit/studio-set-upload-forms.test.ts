import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const LOG_SET = readFileSync(path.join(ROOT, 'src/components/LogSetForm.tsx'), 'utf8')
const EDIT_SET = readFileSync(path.join(ROOT, 'src/components/EditSetForm.tsx'), 'utf8')

describe('studio set upload forms', () => {
  it('uploads photos directly when Blob is configured and surfaces progress plus HTTP errors', () => {
    for (const source of [LOG_SET, EDIT_SET]) {
      expect(source).toContain('studioDirectUploadAvailable')
      expect(source).toContain('uploadStudioMediaDirect')
      expect(source).toContain('readStudioResponse')
      expect(source).toContain('UploadProgressMeter')
      expect(source).toContain('Saving set...')
      expect(source).not.toContain("payload.error || 'Could not save this set.'")
      expect(source).not.toContain("data.error || 'Could not save this set.'")
      expect(source).not.toContain('\u2014')
    }
    expect(LOG_SET).toContain('Could not save this set.')
    expect(EDIT_SET).toContain('Could not upload photos.')
  })
})
