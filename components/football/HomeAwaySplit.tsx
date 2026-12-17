import type { VenueSplit } from '@/lib/teamAnalytics'

function Bar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
      <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
    </div>
  )
}

function Row({ label, home, away, format }: { label: string; home: number; away: number; format: (n: number) => string }) {
  const max = Math.max(home, away, 0.01)
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs text-muted">
        <span>{label}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-10 text-right text-xs font-semibold text-ink">{format(home)}</span>
        <Bar value={home} max={max} />
        <Bar value={away} max={max} />
        <span className="w-10 text-xs font-semibold text-ink">{format(away)}</span>
      </div>
    </div>
  )
}

export default function HomeAwaySplit({ home, away }: { home: VenueSplit; away: VenueSplit }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-medium text-muted">
        <span>Home ({home.played})</span>
        <span>Away ({away.played})</span>
      </div>
      <Row label="Win rate" home={home.winRate} away={away.winRate} format={(n) => `${Math.round(n)}%`} />
      <Row label="Goals / match" home={home.goalsPerMatch} away={away.goalsPerMatch} format={(n) => n.toFixed(1)} />
      <Row label="Clean sheets" home={home.cleanSheets} away={away.cleanSheets} format={(n) => `${n}`} />
      <Row label="Points / match" home={home.pointsPerMatch} away={away.pointsPerMatch} format={(n) => n.toFixed(1)} />
    </div>
  )
}
