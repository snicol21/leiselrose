export const STUDIO_VCARD_PATH = '/leisel-rose.vcf'
export const STUDIO_VCARD_FILENAME = 'leisel-rose.vcf'
export const STUDIO_VCARD_CONTENT_TYPE = 'text/x-vcard'
export const STUDIO_VCARD_PHONE = '+18557746139'
export const STUDIO_VCARD_MEDIA_URL = 'https://leiselrose.com/leisel-rose.vcf'

export function studioVcardHeaders(): Array<{ key: string; value: string }> {
  return [
    { key: 'Content-Type', value: STUDIO_VCARD_CONTENT_TYPE },
    { key: 'Content-Disposition', value: `inline; filename="${STUDIO_VCARD_FILENAME}"` },
    { key: 'Cache-Control', value: 'no-cache' },
  ]
}
