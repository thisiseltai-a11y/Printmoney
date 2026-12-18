import { ImageResponse } from 'next/og'
import { getPrediction, getPredictionParticipation, getDisplayStatus } from '@/lib/predictions'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const MIN_VOTES_TO_SHOW_SPLIT = 5

// Per-prediction social preview: the question plus the current Yes/No-style
// split when there's enough real participation to show one honestly.
export default async function PredictionOgImage({ params }: { params: { id: string } }) {
  const prediction = await getPrediction(Number(params.id))

  if (!prediction) {
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#0B0F17',
            fontSize: 56,
            color: '#F1F5F9',
          }}
        >
          BackYourTake
        </div>
      ),
      { ...size }
    )
  }

  const participation = await getPredictionParticipation(prediction.id)
  const status = getDisplayStatus(prediction)
  const showSplit = participation.totalVotes >= MIN_VOTES_TO_SHOW_SPLIT

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#0B0F17',
          padding: 72,
        }}
      >
        <div style={{ display: 'flex', fontSize: 32, fontWeight: 700, fontStyle: 'italic' }}>
          <span style={{ color: '#F1F5F9' }}>BACKYOUR</span>
          <span style={{ color: '#3478F6' }}>TAKE</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 26, color: '#3478F6', textTransform: 'uppercase', letterSpacing: 2 }}>
            {status === 'resolved' ? 'Resolved Prediction' : 'Make Your Prediction'}
          </div>
          <div style={{ display: 'flex', marginTop: 20, fontSize: 56, fontWeight: 700, color: '#F1F5F9', lineHeight: 1.15 }}>
            {prediction.title}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {prediction.options.slice(0, 2).map((opt) => {
            const votes = participation.tallies.find((t) => t.optionId === opt.id)?.votes ?? 0
            const pct = showSplit && participation.totalVotes > 0 ? Math.round((votes / participation.totalVotes) * 100) : null
            return (
              <div key={opt.id} style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 32, color: '#F1F5F9' }}>
                <span>{opt.label}</span>
                {pct !== null ? <span style={{ color: '#94A3B8' }}>{pct}%</span> : null}
              </div>
            )
          })}
          <div style={{ display: 'flex', marginTop: 24, fontSize: 24, color: '#94A3B8' }}>
            {showSplit ? `${participation.totalVotes} community predictions — not betting odds` : 'Be the first to make a prediction'}
          </div>
        </div>
      </div>
    ),
    { ...size }
  )
}
