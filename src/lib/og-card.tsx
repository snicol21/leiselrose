import { ImageResponse } from 'next/og'
import { fetchImageDataUrl, OG_BLACK, OG_PEACH, OG_SIZE, OG_WHITE, wordmarkSrc } from './og-assets'
import { SITE_TAGLINE } from './site'

type BrandCardInput = {
  title?: string
  photoUrl?: string | null
  stripUrl?: string | null
}

export async function renderBrandOgImage(input: BrandCardInput = {}) {
  const [wordmark, photo, strip] = await Promise.all([
    wordmarkSrc(),
    fetchImageDataUrl(input.photoUrl),
    fetchImageDataUrl(input.stripUrl),
  ])
  const title = (input.title || '').trim()
  const hasPhoto = Boolean(photo)

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: OG_BLACK,
          color: OG_WHITE,
          padding: 28,
        }}
      >
        <div
          style={{
            display: 'flex',
            width: '100%',
            height: '100%',
            border: `3px solid ${OG_PEACH}`,
            borderRadius: 28,
            padding: 28,
            gap: 28,
          }}
        >
          {hasPhoto ? (
            <div
              style={{
                display: 'flex',
                width: 430,
                height: '100%',
                borderRadius: 22,
                overflow: 'hidden',
                background: '#141418',
                border: `1px solid ${OG_PEACH}`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo!} alt="" width={430} height={568} style={{ objectFit: 'cover' }} />
            </div>
          ) : null}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              flex: 1,
              minWidth: 0,
              paddingTop: 8,
              paddingBottom: 4,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={wordmark} alt="" width={hasPhoto ? 360 : 520} height={hasPhoto ? 140 : 202} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  display: 'flex',
                  fontSize: hasPhoto ? 52 : 42,
                  lineHeight: 1.1,
                  color: OG_WHITE,
                  maxWidth: hasPhoto ? 620 : 980,
                }}
              >
                {title || SITE_TAGLINE}
              </div>
              {strip ? (
                <div
                  style={{
                    display: 'flex',
                    width: '100%',
                    height: 92,
                    borderRadius: 16,
                    overflow: 'hidden',
                    border: `1px solid ${OG_PEACH}`,
                    background: '#141418',
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={strip} alt="" width={hasPhoto ? 620 : 980} height={92} style={{ objectFit: 'cover' }} />
                </div>
              ) : (
                <div style={{ display: 'flex', fontSize: 26, color: OG_PEACH }}>
                  {title ? SITE_TAGLINE : 'Invite-only nail art studio'}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', fontSize: 24, color: OG_PEACH, letterSpacing: 1 }}>leiselrose.com</div>
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  )
}
