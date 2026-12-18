import { ImageResponse } from 'next/og'

export const size = { width: 32, height: 32 }
export const contentType = 'image/png'

// Compact "BYT" brand mark — BackYourTake's favicon/mobile-icon symbol.
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0b0f17',
          borderRadius: 7,
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 16,
            fontWeight: 700,
            fontStyle: 'italic',
            letterSpacing: -1,
          }}
        >
          <span style={{ color: '#f1f5f9' }}>BY</span>
          <span style={{ color: '#3478f6' }}>T</span>
        </div>
      </div>
    ),
    { ...size }
  )
}
