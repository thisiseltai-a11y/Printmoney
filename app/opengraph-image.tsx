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
                d="M16 58 L60 20 L104 58"
                stroke="#fff"
                strokeWidth={9}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x={34} y={57} width={52} height={49} rx={12} stroke="#fff" strokeWidth={9} fill="none" />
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
