import Link from 'next/link'
import Image from 'next/image'
import { shortTeamName, type Match, type MatchTeam } from '@/lib/footballData'

const LIVE_STATUSES = new Set(['IN_PLAY', 'PAUSED'])

function TeamSide({ team, align = 'start', compact = false }: { team: MatchTeam; align?: 'start' | 'end'; compact?: boolean }) {
  const crestSize = compact ? 16 : 20
  const crest = team.crest ? (
    <Image
      src={team.crest}
      alt=""
      width={crestSize}
      height={crestSize}
      className={`shrink-0 object-contain ${compact ? 'h-4 w-4' : 'h-5 w-5'}`}
      unoptimized
    />
  ) : (
    <div className={`shrink-0 rounded-full bg-raised ${compact ? 'h-4 w-4' : 'h-5 w-5'}`} />
  )
  const name = <span className={`truncate text-ink ${compact ? 'text-xs' : 'text-sm'}`}>{shortTeamName(team)}</span>

  return (
    <div className={`flex min-w-0 flex-1 items-center gap-1.5 ${align === 'end' ? 'justify-end' : 'justify-start'}`}>
      {align === 'end' ? (
        <>
          {name}
          {crest}
        </>
      ) : (
        <>
          {crest}
          {name}
        </>
      )}
    </div>
  )
}

export default function MatchRow({ match, compact = false }: { match: Match; compact?: boolean }) {
  const isLive = LIVE_STATUSES.has(match.status)
  const isFinished = match.status === 'FINISHED'
  const hasScore = match.score.fullTime.home !== null

  return (
    <Link
      href={`/matches/${match.id}`}
      className={`flex items-center gap-2 transition hover:bg-raised/50 first:pt-0 last:pb-0 ${compact ? 'py-2' : 'py-3'}`}
    >
      <TeamSide team={match.homeTeam} compact={compact} />

      <div className={`flex shrink-0 flex-col items-center ${compact ? 'w-12' : 'w-16'}`}>
        {hasScore ? (
          <span className={`font-semibold ${compact ? 'text-xs' : 'text-sm'} ${isLive ? 'text-live' : 'text-ink'}`}>
            {match.score.fullTime.home} – {match.score.fullTime.away}
          </span>
        ) : (
          <span className="text-xs text-muted">
            {new Date(match.utcDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
        {isLive && <span className="text-[10px] font-semibold uppercase tracking-wide text-live">Live</span>}
        {!isLive && !isFinished && !hasScore && !compact && (
          <span className="text-[10px] text-muted/70">{new Date(match.utcDate).toLocaleDateString()}</span>
        )}
      </div>

      <TeamSide team={match.awayTeam} align="end" compact={compact} />
    </Link>
  )
}
