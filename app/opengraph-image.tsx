import { ImageResponse } from 'next/og'
import { SITE_TAGLINE, SITE_TAGLINE_ACCENT, SITE_SUBTAGLINE } from '@/config/site'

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
          background: '#0B0F17',
          padding: 64,
        }}
      >
        <div style={{ display: 'flex', fontSize: 88, fontWeight: 700, fontStyle: 'italic', letterSpacing: -2 }}>
          <span style={{ color: '#F1F5F9' }}>BACKYOUR</span>
          <span style={{ color: '#3478F6' }}>TAKE</span>
        </div>
        <div style={{ display: 'flex', marginTop: 28, fontSize: 40, color: '#F1F5F9' }}>
          {SITE_TAGLINE} <span style={{ color: '#3478F6', marginLeft: 14 }}>{SITE_TAGLINE_ACCENT}</span>
        </div>
        <div style={{ display: 'flex', marginTop: 16, fontSize: 28, color: '#94A3B8' }}>{SITE_SUBTAGLINE}</div>
      </div>
    ),
    { ...size }
  )
}
