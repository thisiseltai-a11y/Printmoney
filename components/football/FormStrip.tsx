import Link from 'next/link'
import type { FormMatch, MatchResult } from '@/lib/teamAnalytics'

const RESULT_STYLES: Record<MatchResult, string> = {
  W: 'bg-good/15 text-good border-good/40',
  D: 'bg-muted/10 text-muted border-line',
  L: 'bg-critical/15 text-critical border-critical/40',
}

export default function FormStrip({ teamId, matches }: { teamId: number; matches: FormMatch[] }) {
  if (matches.length === 0) {
    return <p className="text-sm text-muted">No recent results to show.</p>
  }

  const record = matches.reduce(
    (acc, m) => {
      if (m.result === 'W') acc.w++
      else if (m.result === 'D') acc.d++
      else if (m.result === 'L') acc.l++
      return acc
    },
    { w: 0, d: 0, l: 0 }
  )

  return (
    <div>
      <div className="flex items-center gap-2">
        {/* Oldest first, so the strip reads left-to-right chronologically. */}
        {matches
          .slice()
          .reverse()
          .map((m) => {
            const isHome = m.homeTeam.id === teamId
            const opponent = isHome ? m.awayTeam.name : m.homeTeam.name
            const { home, away } = m.score.fullTime
            const scoreLabel = home !== null && away !== null ? `${home}-${away}` : ''
            return (
              <Link
                key={m.id}
                href={`/matches/${m.id}`}
                title={`${isHome ? 'vs' : '@'} ${opponent} ${scoreLabel}`}
                className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold ${
                  m.result ? RESULT_STYLES[m.result] : 'border-line text-muted'
                }`}
              >
                {m.result ?? '—'}
              </Link>
            )
          })}
      </div>
      <p className="mt-2 text-xs text-muted">
        Last {matches.length}: {record.w}W {record.d}D {record.l}L
      </p>
    </div>
  )
}
