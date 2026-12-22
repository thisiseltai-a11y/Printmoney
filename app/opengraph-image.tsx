import { ImageResponse } from 'next/og'
import { SITE_NAME, SITE_TAGLINE, SITE_TAGLINE_ACCENT, SITE_SUBTAGLINE } from '@/config/site'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Default social sharing preview (Open Graph/Twitter card) for any page
// that doesn't set its own — the wordmark plus the primary slogan.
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
          background: '#FFFFFF',
          padding: 64,
        }}
      >
        <div style={{ display: 'flex', fontSize: 92, fontWeight: 700, letterSpacing: -2, color: '#0F172A' }}>
          {SITE_NAME}
        </div>
        <div style={{ display: 'flex', marginTop: 28, fontSize: 40, color: '#0F172A' }}>
          {SITE_TAGLINE} <span style={{ color: '#3478F6', marginLeft: 14 }}>{SITE_TAGLINE_ACCENT}</span>
        </div>
        <div style={{ display: 'flex', marginTop: 16, fontSize: 28, color: '#64748B' }}>{SITE_SUBTAGLINE}</div>
      </div>
    ),
    { ...size }
  )
}
