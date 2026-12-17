import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { footballDataConfigured, getMatch, getTeamSeasonMatches } from '@/lib/footballData'
import { currentSeason } from '@/lib/footballDataSync'
import { computeHomeAwaySplit, computeSeasonOverview, recentForm } from '@/lib/teamAnalytics'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import FetchError from '@/components/football/FetchError'
import MatchTimeline from '@/components/football/MatchTimeline'
import MatchLineups from '@/components/football/MatchLineups'
import TeamHeadToHead, { type HeadToHeadTeam } from '@/components/football/TeamHeadToHead'

const LIVE_STATUSES = new Set(['IN_PLAY', 'PAUSED'])

export default async function MatchPage({ params }: { params: { id: string } }) {
  if (!footballDataConfigured()) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <ConnectDataNotice />
      </div>
    )
  }

  const { match, error } = await getMatch(params.id)
  if (!match) {
    if (error) {
      return (
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
          <FetchError message={error} />
        </div>
      )
    }
    notFound()
  }

  const isLive = LIVE_STATUSES.has(match.status)
  const isFinished = match.status === 'FINISHED'
  const hasScore = match.score.fullTime.home !== null
  const hasEvents = (match.goals?.length ?? 0) > 0 || (match.bookings?.length ?? 0) > 0 || (match.substitutions?.length ?? 0) > 0

  const season = currentSeason()
  const [homeSeason, awaySeason] = await Promise.all([
    getTeamSeasonMatches(match.homeTeam.id, season),
    getTeamSeasonMatches(match.awayTeam.id, season),
  ])

  let headToHead: { home: HeadToHeadTeam; away: HeadToHeadTeam } | null = null
  if (homeSeason.rows.length > 0 || awaySeason.rows.length > 0) {
    const homeSplit = computeHomeAwaySplit(homeSeason.rows, match.homeTeam.id)
    const awaySplit = computeHomeAwaySplit(awaySeason.rows, match.awayTeam.id)
    headToHead = {
      home: {
        id: match.homeTeam.id,
        name: match.homeTeam.name,
        crest: match.homeTeam.crest,
        recent: recentForm(homeSeason.rows, match.homeTeam.id, 5),
        overview: computeSeasonOverview(homeSeason.rows, match.homeTeam.id),
        venueSplit: homeSplit.home,
        venueLabel: 'Home',
      },
      away: {
        id: match.awayTeam.id,
        name: match.awayTeam.name,
        crest: match.awayTeam.crest,
        recent: recentForm(awaySeason.rows, match.awayTeam.id, 5),
        overview: computeSeasonOverview(awaySeason.rows, match.awayTeam.id),
        venueSplit: awaySplit.away,
        venueLabel: 'Away',
      },
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      {match.competition && <p className="text-center text-sm text-muted">{match.competition.name}</p>}
      <div className="mt-4 flex items-center justify-center gap-6 rounded-card border border-line bg-panel p-8">
        <TeamHeader team={match.homeTeam} />

        <div className="flex flex-col items-center">
          {hasScore ? (
            <span className={`text-3xl font-bold ${isLive ? 'text-accent' : 'text-ink'}`}>
              {match.score.fullTime.home} – {match.score.fullTime.away}
            </span>
          ) : (
            <span className="text-lg font-semibold text-ink">
              {new Date(match.utcDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
            </span>
          )}
          <span className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted">
            {isLive ? <span className="text-accent">Live</span> : isFinished ? 'Full time' : match.status}
          </span>
        </div>

        <TeamHeader team={match.awayTeam} />
      </div>

      {isFinished && (
        <section className="mt-6 rounded-card border border-line bg-panel p-6">
          <h2 className="text-sm font-semibold text-ink">Match events</h2>
          <p className="mt-1 text-xs text-muted">
            Goals, cards and substitutions. This data source doesn&apos;t provide possession or shot stats for any
            match.
          </p>
          <div className="mt-4">
            <MatchTimeline match={match} />
          </div>
        </section>
      )}

      {hasEvents && (
        <section className="mt-6 rounded-card border border-line bg-panel p-6">
          <h2 className="text-sm font-semibold text-ink">Lineups</h2>
          <div className="mt-4">
            <MatchLineups match={match} />
          </div>
        </section>
      )}

      <section className="mt-6 rounded-card border border-line bg-panel p-6">
        <h2 className="text-sm font-semibold text-ink">Team comparison</h2>
        <p className="mt-1 text-xs text-muted">
          {isFinished ? "Both teams' form this season." : 'Pre-match form for both teams this season.'}
        </p>
        <div className="mt-4">
          {headToHead ? (
            <TeamHeadToHead home={headToHead.home} away={headToHead.away} />
          ) : (
            <p className="py-6 text-center text-sm text-muted">Not enough synced data yet to compare these teams.</p>
          )}
        </div>
      </section>
    </div>
  )
}

function TeamHeader({ team }: { team: { id: number; name: string; crest: string | null } }) {
  return (
    <Link href={`/teams/${team.id}`} className="flex flex-1 flex-col items-center gap-3 hover:opacity-80">
      {team.crest ? (
        <Image src={team.crest} alt="" width={56} height={56} className="h-14 w-14 object-contain" unoptimized />
      ) : (
        <div className="h-14 w-14 rounded-full bg-raised" />
      )}
      <span className="text-center text-sm font-medium text-ink">{team.name}</span>
    </Link>
  )
}
