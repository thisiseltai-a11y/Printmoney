import Link from 'next/link'
import Image from 'next/image'
import type { Match } from '@/lib/footballData'

const LIVE_STATUSES = new Set(['IN_PLAY', 'PAUSED'])

function TeamSide({ name, crest }: { name: string; crest: string | null }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      {crest ? (
        <Image src={crest} alt="" width={20} height={20} className="h-5 w-5 shrink-0 object-contain" unoptimized />
      ) : (
        <div className="h-5 w-5 shrink-0 rounded-full bg-raised" />
      )}
      <span className="truncate text-sm text-ink">{name}</span>
    </div>
  )
}

export default function MatchRow({ match }: { match: Match }) {
  const isLive = LIVE_STATUSES.has(match.status)
  const isFinished = match.status === 'FINISHED'
  const hasScore = match.score.fullTime.home !== null

  return (
    <Link
      href={`/matches/${match.id}`}
      className="flex items-center gap-3 py-3 transition hover:bg-raised/50 first:pt-0 last:pb-0"
    >
      <TeamSide name={match.homeTeam.name} crest={match.homeTeam.crest} />

      <div className="flex w-16 shrink-0 flex-col items-center">
        {hasScore ? (
          <span className={`text-sm font-semibold ${isLive ? 'text-accent' : 'text-ink'}`}>
            {match.score.fullTime.home} – {match.score.fullTime.away}
          </span>
        ) : (
          <span className="text-xs text-muted">
            {new Date(match.utcDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
        {isLive && <span className="text-[10px] font-semibold uppercase tracking-wide text-accent">Live</span>}
        {!isLive && !isFinished && !hasScore && (
          <span className="text-[10px] text-muted/70">{new Date(match.utcDate).toLocaleDateString()}</span>
        )}
      </div>

      <TeamSide name={match.awayTeam.name} crest={match.awayTeam.crest} />
    </Link>
  )
}
