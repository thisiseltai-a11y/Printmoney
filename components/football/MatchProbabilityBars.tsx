import type { MatchWinProbability } from '@/lib/matchPrediction'

export type ProbabilitySource = 'model' | 'polymarket'

export default function MatchProbabilityBars({
  probability,
  homeLabel,
  awayLabel,
  source,
  marketUrl,
}: {
  probability: MatchWinProbability
  homeLabel: string
  awayLabel: string
  source: ProbabilitySource
  marketUrl?: string
}) {
  const { homePct, drawPct, awayPct } = probability

  return (
    <div className="w-full">
      <div className="flex h-6 w-full overflow-hidden rounded-sm text-[11px] font-semibold text-white">
        <div className="flex items-center justify-center bg-accent" style={{ width: `${homePct}%` }}>
          {homePct >= 12 ? `${homePct}%` : ''}
        </div>
        <div className="flex items-center justify-center bg-muted/40 text-ink" style={{ width: `${drawPct}%` }}>
          {drawPct >= 12 ? `${drawPct}%` : ''}
        </div>
        <div className="flex items-center justify-center bg-chartRed" style={{ width: `${awayPct}%` }}>
          {awayPct >= 12 ? `${awayPct}%` : ''}
        </div>
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{homeLabel}</span>
        <span>Draw</span>
        <span>{awayLabel}</span>
      </div>
      <p className="mt-1 text-[10px] text-muted/70">
        {source === 'polymarket' ? (
          <>
            Polymarket market odds, not a bookmaker —{' '}
            {marketUrl ? (
              <a href={marketUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-accent">
                view market
              </a>
            ) : (
              'real-money prediction market'
            )}
          </>
        ) : (
          "Estimated from this season's stats, not betting odds"
        )}
      </p>
    </div>
  )
}
