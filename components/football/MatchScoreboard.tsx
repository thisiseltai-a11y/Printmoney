import Image from 'next/image'
import Link from 'next/link'
import type { Match } from '@/lib/footballData'
import { shortTeamName } from '@/lib/footballData'
import { ordinal } from '@/lib/teamAnalytics'

// Readable labels for the terminal statuses that aren't a normal finish —
// shown plainly instead of the raw API status string (e.g. "SUSPENDED").
const STATUS_LABELS: Record<string, string> = {
  POSTPONED: 'Postponed',
  CANCELLED: 'Cancelled',
  SUSPENDED: 'Suspended',
  AWARDED: 'Awarded',
}

function TeamHeader({
  team,
  position,
}: {
  team: { id: number; name: string; shortName?: string | null; crest: string | null }
  // The team's current league position in whichever of our 3 tracked
  // competitions it's found in (see getTeamStanding) — null if the fetch
  // failed or the team isn't in any of them, in which case no badge is
  // shown rather than a guess.
  position?: number | null
}) {
  return (
    <Link
      href={`/teams/${team.id}`}
      className="flex w-20 shrink-0 flex-col items-center gap-2 hover:opacity-80 sm:w-28 sm:gap-3"
    >
      {team.crest ? (
        <Image src={team.crest} alt="" width={64} height={64} className="h-12 w-12 object-contain sm:h-16 sm:w-16" unoptimized />
      ) : (
        <div className="h-12 w-12 rounded-full bg-raised sm:h-16 sm:w-16" />
      )}
      <span className="line-clamp-2 text-center text-xs font-medium leading-snug text-ink sm:text-sm">
        {shortTeamName(team)}
      </span>
      {position != null && (
        <span className="rounded-full bg-raised px-2 py-0.5 text-[10px] font-semibold text-muted">
          {ordinal(position)}
        </span>
      )}
    </Link>
  )
}

export default function MatchScoreboard({
  match,
  homePosition,
  awayPosition,
}: {
  match: Match
  homePosition: number | null
  awayPosition: number | null
}) {
  const isPlaying = match.status === 'IN_PLAY'
  const isHalftime = match.status === 'PAUSED'
  const isLive = isPlaying || isHalftime
  const isFinished = match.status === 'FINISHED'
  const otherStatusLabel = STATUS_LABELS[match.status] ?? null
  const hasScore = match.score.fullTime.home !== null

  return (
    <>
      {match.competition && (
        <p className="text-center">
          <span className="inline-block rounded-full bg-raised px-3 py-1 text-xs font-medium uppercase tracking-wide text-muted">
            {match.competition.name}
          </span>
        </p>
      )}
      <div
        className={`mt-4 flex items-center justify-center gap-3 rounded-card border p-4 sm:gap-6 sm:p-8 ${
          isLive
            ? 'border-live/30 bg-gradient-to-b from-live/10 via-panel to-panel'
            : 'border-line bg-gradient-to-b from-raised/50 to-panel'
        }`}
      >
        <TeamHeader team={match.homeTeam} position={homePosition} />

        <div className="flex shrink-0 flex-col items-center">
          {hasScore ? (
            <span
              className={`text-3xl font-bold tracking-tight sm:text-4xl ${
                isLive ? 'text-live drop-shadow-[0_0_14px_rgba(244,63,94,0.35)]' : 'text-ink'
              }`}
            >
              {match.score.fullTime.home} – {match.score.fullTime.away}
            </span>
          ) : (
            <span className="text-center text-xs font-semibold text-ink sm:text-lg">
              {new Date(match.utcDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
            </span>
          )}
          <span className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            {isPlaying ? (
              <>
                <span className="relative flex h-2 w-2" aria-hidden>
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-live opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-live" />
                </span>
                <span className="text-live">
                  Live
                  {typeof match.minute === 'number' ? ` · ${match.minute}${match.injuryTime ? `+${match.injuryTime}` : ''}'` : ''}
                </span>
              </>
            ) : isHalftime ? (
              <>
                <span className="relative inline-flex h-2 w-2 rounded-full bg-live" aria-hidden />
                <span className="text-live">Half-time</span>
              </>
            ) : isFinished ? (
              'Full time'
            ) : (
              otherStatusLabel ?? 'Upcoming'
            )}
          </span>
        </div>

        <TeamHeader team={match.awayTeam} position={awayPosition} />
      </div>
    </>
  )
}
