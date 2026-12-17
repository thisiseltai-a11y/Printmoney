import Link from 'next/link'
import type { Match, MatchLineupPlayer } from '@/lib/footballData'

function LineupList({ title, players }: { title: string; players: MatchLineupPlayer[] }) {
  if (players.length === 0) return null
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{title}</p>
      <ul className="space-y-1.5 text-sm">
        {players.map((p) => (
          <li key={p.id} className="flex items-center gap-2">
            {p.shirtNumber != null && <span className="w-5 shrink-0 text-xs text-muted">{p.shirtNumber}</span>}
            <Link href={`/compare?ids=${p.id}`} className="truncate text-ink hover:text-accent">
              {p.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function MatchLineups({ match }: { match: Match }) {
  const hasAny = (match.homeTeam.lineup?.length ?? 0) > 0 || (match.awayTeam.lineup?.length ?? 0) > 0
  if (!hasAny) {
    return <p className="py-6 text-center text-sm text-muted">Lineups aren&apos;t available for this match.</p>
  }

  return (
    <div className="grid grid-cols-2 gap-6">
      <div className="space-y-4">
        <LineupList title="Starting XI" players={match.homeTeam.lineup ?? []} />
        <LineupList title="Bench" players={match.homeTeam.bench ?? []} />
      </div>
      <div className="space-y-4">
        <LineupList title="Starting XI" players={match.awayTeam.lineup ?? []} />
        <LineupList title="Bench" players={match.awayTeam.bench ?? []} />
      </div>
    </div>
  )
}
