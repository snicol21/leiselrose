import { ImageResponse } from 'next/og'
import { OG_BLACK, OG_PEACH, OG_SIZE, OG_WHITE, wordmarkSrc } from './og-assets'
import { REFERRAL_INVITE_SUBTITLE, referralInviteTitle } from './referral-share'

export async function renderReferralOgImage(firstName?: string | null) {
  const wordmark = await wordmarkSrc()
  const name = String(firstName || '').trim()
  const headline = name ? referralInviteTitle(name) : 'You are invited to Leisel Rose'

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
        <div
          style={{
            position: 'absolute',
            top: -80,
            left: 260,
            width: 680,
            height: 420,
            borderRadius: 999,
            background: 'radial-gradient(circle, rgba(244,178,161,0.38) 0%, rgba(244,178,161,0.08) 42%, rgba(11,10,12,0) 72%)',
            display: 'flex',
          }}
        />
        <div
          style={{
            display: 'flex',
            width: '100%',
            height: '100%',
            border: `2px solid ${OG_PEACH}`,
            borderRadius: 32,
            padding: '36px 44px',
            flexDirection: 'column',
            justifyContent: 'space-between',
            background: 'linear-gradient(180deg, rgba(244,178,161,0.08), rgba(11,10,12,0.2))',
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={wordmark} alt="" width={280} height={109} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                display: 'flex',
                color: OG_PEACH,
                fontSize: 22,
                letterSpacing: 4,
              }}
            >
              PERSONAL INVITE
            </div>
            <div
              style={{
                display: 'flex',
                fontSize: 58,
                lineHeight: 1.08,
                color: OG_WHITE,
                maxWidth: 980,
                fontFamily: 'Georgia, Times New Roman, serif',
              }}
            >
              {headline}
            </div>
            <div style={{ display: 'flex', fontSize: 28, color: OG_PEACH }}>{REFERRAL_INVITE_SUBTITLE}</div>
          </div>
          <div style={{ display: 'flex', fontSize: 22, color: OG_PEACH, letterSpacing: 1 }}>leiselrose.com</div>
        </div>
      </div>
    ),
    OG_SIZE,
  )
}
