import { ImageResponse } from 'next/og'

export const size = { width: 32, height: 32 }
export const contentType = 'image/png'

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: 3,
          background: '#0b0e14',
          borderRadius: 7,
          padding: '7px 6px',
        }}
      >
        <div style={{ width: 5, height: 10, background: '#3b82f6', borderRadius: 1 }} />
        <div style={{ width: 5, height: 16, background: '#3b82f6', borderRadius: 1 }} />
        <div style={{ width: 5, height: 7, background: '#3b82f6', borderRadius: 1 }} />
      </div>
    ),
    { ...size }
  )
}
