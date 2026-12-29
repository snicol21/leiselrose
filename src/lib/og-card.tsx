import { ImageResponse } from 'next/og'
import { fetchImageDataUrl, OG_BLACK, OG_PEACH, OG_SIZE, OG_WHITE, wordmarkSrc } from './og-assets'
import {
  INVITATION_OG_DESCRIPTION,
  INVITATION_OG_TITLE,
  STUDIO_OG_DESCRIPTION,
} from './og-share'
import { SITE_TAGLINE } from './site'

type BrandCardInput = {
  title?: string
  photoUrl?: string | null
}

type OgCardKind = 'receipt' | 'invitation' | 'referral' | 'lookbook' | 'studio'

export type OgCardInput = {
  kind: OgCardKind
  title: string
  subtitle?: string
  photoUrl?: string | null
}

const KIND_LABEL: Record<OgCardKind, string> = {
  receipt: 'Receipt',
  invitation: 'Invitation',
  referral: 'Friend invite',
  lookbook: 'Lookbook',
  studio: 'Studio',
}

export async function renderBrandOgImage(input: BrandCardInput = {}) {
  const [wordmark, photo] = await Promise.all([
    wordmarkSrc(),
    fetchImageDataUrl(input.photoUrl),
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
              <div style={{ display: 'flex', fontSize: 26, color: OG_PEACH }}>
                {title ? SITE_TAGLINE : 'Invite-only nail art studio'}
              </div>
            </div>
            <div style={{ display: 'flex', fontSize: 24, color: OG_PEACH, letterSpacing: 1 }}>leiselrose.com</div>
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  )
}

function LabelPill({ label }: { label: string }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        alignSelf: 'flex-start',
        background: OG_PEACH,
        color: OG_BLACK,
        borderRadius: 999,
        padding: '8px 18px',
        fontSize: 22,
        letterSpacing: 1.4,
      }}
    >
      {label}
    </div>
  )
}

const ICON_STROKE = {
  fill: 'none',
  stroke: OG_PEACH,
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

function KindIcon({ kind }: { kind: OgCardKind }) {
  return (
    <svg width="52" height="52" viewBox="0 0 48 48">
      {kind === 'invitation' ? (
        <>
          <path d="M7 15h34v22H7z" {...ICON_STROKE} />
          <path d="M7 15 24 27.5 41 15" {...ICON_STROKE} />
          <path d="M7 37 18.5 26.5" {...ICON_STROKE} />
          <path d="M41 37 29.5 26.5" {...ICON_STROKE} />
          <circle cx="24" cy="29.5" r="5.2" {...ICON_STROKE} />
          <path d="M24 25.6c1.8 1.3 1.8 3.4 0 5.1-1.8-1.7-1.8-3.8 0-5.1z" {...ICON_STROKE} />
          <path d="M20.6 29.2c1.5-.4 2.7.6 3.4 2.1" {...ICON_STROKE} />
          <path d="M27.4 29.2c-1.5-.4-2.7.6-3.4 2.1" {...ICON_STROKE} />
        </>
      ) : null}
      {kind === 'receipt' ? (
        <>
          <path d="M18.5 6.5h11v7h-11z" {...ICON_STROKE} />
          <path d="M20.5 13.5h7v4h-7z" {...ICON_STROKE} />
          <path d="M15 17.5h18c1.7 0 3 1.3 3 3v16.5c0 1.7-1.3 3-3 3H15c-1.7 0-3-1.3-3-3V20.5c0-1.7 1.3-3 3-3z" {...ICON_STROKE} />
          <path d="M18.5 26h11" {...ICON_STROKE} />
          <path d="M37.5 8.5v7.5" {...ICON_STROKE} />
          <path d="M33.8 12.2h7.5" {...ICON_STROKE} />
          <path d="M34.8 9.6 40.2 15" {...ICON_STROKE} />
          <path d="M40.2 9.6 34.8 15" {...ICON_STROKE} />
        </>
      ) : null}
      {kind === 'referral' ? (
        <>
          <circle cx="16.2" cy="17.4" r="2.4" {...ICON_STROKE} />
          <path d="M16.2 10.8c3.1 1.6 4.6 4.1 4.3 7.1" {...ICON_STROKE} />
          <path d="M16.2 10.8c-3.1 1.6-4.6 4.1-4.3 7.1" {...ICON_STROKE} />
          <path d="M10.2 19.4c2.2 3.2 5.1 4.4 8.2 3.4" {...ICON_STROKE} />
          <path d="M22.2 19.4c-2.2 3.2-5.1 4.4-8.2 3.4" {...ICON_STROKE} />
          <path d="M16.2 24.6c.4 5.6-.7 10.1-3 13.6" {...ICON_STROKE} />
          <circle cx="31.8" cy="17.4" r="2.4" {...ICON_STROKE} />
          <path d="M31.8 10.8c3.1 1.6 4.6 4.1 4.3 7.1" {...ICON_STROKE} />
          <path d="M31.8 10.8c-3.1 1.6-4.6 4.1-4.3 7.1" {...ICON_STROKE} />
          <path d="M25.8 19.4c2.2 3.2 5.1 4.4 8.2 3.4" {...ICON_STROKE} />
          <path d="M37.8 19.4c-2.2 3.2-5.1 4.4-8.2 3.4" {...ICON_STROKE} />
          <path d="M31.8 24.6c-.4 5.6.7 10.1 3 13.6" {...ICON_STROKE} />
        </>
      ) : null}
      {kind === 'lookbook' ? (
        <>
          <path d="M24 6.8c6.2 0 9.8 5.2 9.8 12.1 0 8.8-3.8 17.6-9.8 20.1-6-2.5-9.8-11.3-9.8-20.1C14.2 12 17.8 6.8 24 6.8z" {...ICON_STROKE} />
          <path d="M19.2 16.4c1.8-2.8 4-4.1 6.8-4.1" {...ICON_STROKE} />
          <path d="M29.6 14.8c1 1.5 1.5 3.3 1.5 5.3" {...ICON_STROKE} />
        </>
      ) : null}
      {kind === 'studio' ? (
        <>
          <path d="M12.5 36.5 30.5 10.5" {...ICON_STROKE} />
          <path d="M28.2 8.2c2.2-.8 4.6.2 5.6 2.2s.4 4.4-1.4 5.6l-4.6-6.2-.4-1.6z" {...ICON_STROKE} />
          <path d="M29.4 11.4c1.8 1.2 2.6 2.8 2.2 4.6" {...ICON_STROKE} />
          <path d="M13.8 38.2c-1.6 1-3.6.7-4.6-.8" {...ICON_STROKE} />
          <path d="M36.4 37.2 15.4 10.4" {...ICON_STROKE} />
          <path d="M13.6 8.2h5.2c1.3 0 2.3 1 2.3 2.3v1.8h-9.8V10.5c0-1.3 1-2.3 2.3-2.3z" {...ICON_STROKE} />
          <path d="M33.8 38.6c1.8.9 4 .4 5.1-1.2" {...ICON_STROKE} />
        </>
      ) : null}
    </svg>
  )
}

function PhotoPane({ photo, wide }: { photo: string; wide?: boolean }) {
  const width = wide ? 560 : 470
  return (
    <div
      style={{
        display: 'flex',
        width,
        height: '100%',
        borderRadius: 24,
        overflow: 'hidden',
        background: '#141418',
        border: `1px solid ${OG_PEACH}`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo} alt="" width={width} height={546} style={{ objectFit: 'cover' }} />
    </div>
  )
}

export async function renderOgCard(input: OgCardInput) {
  const [wordmark, photo] = await Promise.all([
    wordmarkSrc(),
    fetchImageDataUrl(input.photoUrl),
  ])
  const title = (input.title || '').trim()
  const subtitle = (input.subtitle || '').trim()
  const hasPhoto = Boolean(photo) && (input.kind === 'receipt' || input.kind === 'lookbook')
  const label = KIND_LABEL[input.kind]
  const widePhoto = input.kind === 'lookbook'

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
          position: 'relative',
        }}
      >
        {input.kind === 'referral' || input.kind === 'invitation' ? (
          <div
            style={{
              position: 'absolute',
              top: -90,
              left: input.kind === 'invitation' ? 300 : 180,
              width: 680,
              height: 420,
              borderRadius: 999,
              background:
                'radial-gradient(circle, rgba(244,178,161,0.38) 0%, rgba(244,178,161,0.08) 42%, rgba(11,10,12,0) 72%)',
              display: 'flex',
            }}
          />
        ) : null}
        <div
          style={{
            display: 'flex',
            width: '100%',
            height: '100%',
            border: `2px solid ${OG_PEACH}`,
            borderRadius: 32,
            padding: hasPhoto ? 26 : '36px 44px',
            gap: 28,
            background:
              input.kind === 'studio'
                ? 'linear-gradient(180deg, rgba(244,178,161,0.04), rgba(11,10,12,0.35))'
                : 'linear-gradient(180deg, rgba(244,178,161,0.08), rgba(11,10,12,0.2))',
          }}
        >
          {hasPhoto ? <PhotoPane photo={photo!} wide={widePhoto} /> : null}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              flex: 1,
              minWidth: 0,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={wordmark}
              alt=""
              width={hasPhoto ? 300 : 340}
              height={hasPhoto ? 117 : 132}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <LabelPill label={label} />
                <KindIcon kind={input.kind} />
              </div>
              <div
                style={{
                  display: 'flex',
                  fontSize: hasPhoto ? 48 : 56,
                  lineHeight: 1.08,
                  color: OG_WHITE,
                  maxWidth: hasPhoto ? 560 : 980,
                }}
              >
                {title}
              </div>
              {subtitle ? (
                <div style={{ display: 'flex', fontSize: 28, color: OG_PEACH, maxWidth: hasPhoto ? 560 : 980 }}>
                  {subtitle}
                </div>
              ) : null}
            </div>
            <div style={{ display: 'flex', fontSize: 22, color: OG_PEACH, letterSpacing: 1 }}>leiselrose.com</div>
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  )
}

export async function renderInvitationOgImage() {
  return renderOgCard({
    kind: 'invitation',
    title: INVITATION_OG_TITLE,
    subtitle: INVITATION_OG_DESCRIPTION,
  })
}

export async function renderStudioOgImage() {
  return renderOgCard({
    kind: 'studio',
    title: 'Studio admin',
    subtitle: STUDIO_OG_DESCRIPTION,
  })
}
