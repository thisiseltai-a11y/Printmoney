import { ImageResponse } from 'next/og'
import { SITE_TAGLINE, SITE_TAGLINE_ACCENT, SITE_SUBTAGLINE, BRAND_COLORS } from '@/config/site'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Default social sharing preview (Open Graph/Twitter card) for any page
// that doesn't set its own — the logo mark, wordmark, and primary slogan.
export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: BRAND_COLORS.pageBg,
          padding: 64,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <div
            style={{
              display: 'flex',
              width: 96,
              height: 96,
              borderRadius: 22,
              background: BRAND_COLORS.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width={62} height={62} viewBox="0 0 120 120">
              <path
                d="M13 60 Q4 60 10 49 L60 13 L110 49 Q116 60 107 60"
                stroke="#fff"
                strokeWidth={9}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x={33} y={40} width={54} height={58} rx={13} stroke="#fff" strokeWidth={9} fill="none" />
              <path d="M43 74 Q60 96 77 74" stroke="#fff" strokeWidth={9} fill="none" strokeLinecap="round" />
            </svg>
          </div>
          <div style={{ display: 'flex', fontSize: 84, fontWeight: 800, letterSpacing: -2, color: BRAND_COLORS.dark }}>
            naboroo
          </div>
        </div>
        <div style={{ display: 'flex', marginTop: 40, fontSize: 40, color: BRAND_COLORS.textPrimary }}>
          {SITE_TAGLINE} <span style={{ color: BRAND_COLORS.primary, marginLeft: 14 }}>{SITE_TAGLINE_ACCENT}</span>
        </div>
        <div style={{ display: 'flex', marginTop: 16, fontSize: 28, color: BRAND_COLORS.textSecondary }}>{SITE_SUBTAGLINE}</div>
      </div>
    ),
    { ...size }
  )
}
