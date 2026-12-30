import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { pwaConfigHeaders } from '../../src/lib/pwa-cache-headers'
import {
  STUDIO_VCARD_CONTENT_TYPE,
  STUDIO_VCARD_FILENAME,
  STUDIO_VCARD_MEDIA_URL,
  STUDIO_VCARD_PATH,
  STUDIO_VCARD_PHONE,
} from '../../src/lib/studio-vcard'

const ROOT = path.resolve(__dirname, '../..')
const VCARD_FILE = path.join(ROOT, 'public/leisel-rose.vcf')
const TOLL_FREE_MMS_LIMIT_BYTES = 600 * 1024

function unfoldVcard(body: string): string {
  return body.replace(/\r\n[ \t]/g, '')
}

describe('studio contact card', () => {
  it('is a public vCard 3.0 file with the studio name, phone, and photo', () => {
    const raw = readFileSync(VCARD_FILE)
    const body = raw.toString('utf8')
    const unfolded = unfoldVcard(body)

    expect(raw.byteLength).toBe(statSync(VCARD_FILE).size)
    expect(raw.byteLength).toBeGreaterThan(200)
    expect(raw.byteLength).toBeLessThan(TOLL_FREE_MMS_LIMIT_BYTES)
    expect(body.startsWith('BEGIN:VCARD\r\n')).toBe(true)
    expect(body.trimEnd().endsWith('END:VCARD')).toBe(true)
    expect(unfolded).toContain('VERSION:3.0')
    expect(unfolded).toContain('FN:Leisel Rose Nails')
    expect(unfolded).toContain('ORG:Leisel Rose Nails')
    expect(unfolded).toContain('N:Leisel Rose Nails;;;;')
    expect(unfolded).toContain('X-ABShowAs:COMPANY')
    expect(unfolded).not.toContain('N:Rose;Leisel;;;')
    expect(unfolded).not.toMatch(/^FN:Leisel Rose$/m)
    expect(unfolded).not.toMatch(/^ORG:Leisel Rose$/m)
    expect(unfolded).toContain(`TEL;TYPE=CELL:${STUDIO_VCARD_PHONE}`)
    expect(unfolded).toContain('URL:https://leiselrose.com')
    expect(unfolded).toContain('NOTE:Nail art studio')
    expect(unfolded).toMatch(/PHOTO;ENCODING=b;TYPE=JPEG:[A-Za-z0-9+/=]+/)
    expect(body).not.toContain('\u2014')

    const photo = unfolded.match(/PHOTO;ENCODING=b;TYPE=JPEG:([A-Za-z0-9+/=]+)/)?.[1]
    expect(photo).toBeTruthy()
    if (!photo) throw new Error('Expected a vCard photo payload')
    const jpeg = Buffer.from(photo, 'base64')
    expect(jpeg.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))).toBe(true)
  })

  it('is served at a stable public URL with Twilio vCard headers', () => {
    expect(STUDIO_VCARD_PATH).toBe('/leisel-rose.vcf')
    expect(STUDIO_VCARD_FILENAME).toBe('leisel-rose.vcf')
    expect(STUDIO_VCARD_FILENAME.length).toBeLessThanOrEqual(20)
    expect(STUDIO_VCARD_MEDIA_URL).toBe('https://leiselrose.com/leisel-rose.vcf')
    expect(STUDIO_VCARD_CONTENT_TYPE).toBe('text/x-vcard')

    const headers = pwaConfigHeaders().find((entry) => entry.source === STUDIO_VCARD_PATH)
    expect(headers).toBeTruthy()
    expect(headers?.headers).toEqual(
      expect.arrayContaining([
        { key: 'Content-Type', value: 'text/x-vcard' },
        { key: 'Content-Disposition', value: 'inline; filename="leisel-rose.vcf"' },
        { key: 'Cache-Control', value: 'no-cache' },
      ]),
    )

    const proxy = readFileSync(path.join(ROOT, 'src/proxy.ts'), 'utf8')
    expect(proxy).not.toContain('leisel-rose.vcf')
    expect(proxy).not.toContain(STUDIO_VCARD_PATH)
  })
})
