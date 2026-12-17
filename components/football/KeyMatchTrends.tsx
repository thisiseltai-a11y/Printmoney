import type { KeyMatchTrends as KeyMatchTrendsData } from '@/lib/teamAnalytics'

function TrendBar({ label, pct }: { label: string; pct: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-muted">{label}</span>
        <span className="font-semibold text-ink">{Math.round(pct)}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-raised">
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
    </div>
  )
}

export default function KeyMatchTrends({ data }: { data: KeyMatchTrendsData }) {
  if (data.sampleSize === 0) {
    return <p className="py-6 text-center text-sm text-muted">Not enough recent matches yet.</p>
  }

  return (
    <div className="space-y-3">
      <TrendBar label="Over 1.5 goals" pct={data.over15Pct} />
      <TrendBar label="Over 2.5 goals" pct={data.over25Pct} />
      <TrendBar label="Both teams to score" pct={data.bttsPct} />
      <TrendBar label="Clean sheet" pct={data.cleanSheetPct} />
      <p className="pt-1 text-[11px] text-muted/70">Based on the last {data.sampleSize} matches.</p>
    </div>
  )
}
