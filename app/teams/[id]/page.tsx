import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { footballDataConfigured, getTeam, getTeamSeasonMatches, getTeamStanding, getUpcomingMatches } from '@/lib/footballData'
import { currentSeason } from '@/lib/footballDataSync'
import {
  computeHomeAwaySplit,
  computeKeyMatchTrends,
  computeRadarMetrics,
  computeSeasonOverview,
  performanceTrend,
  recentForm,
} from '@/lib/teamAnalytics'
import { getTeamPlayerStats } from '@/lib/playerStats'
import { SHOW_CARD_EVENTS } from '@/lib/dataCapabilities'
import { getCurrentUser } from '@/lib/supabase/server'
import { isTeamWatched } from '@/lib/watchlist'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import FetchError from '@/components/football/FetchError'
import FormStrip from '@/components/football/FormStrip'
import HomeAwaySplit from '@/components/football/HomeAwaySplit'
import KeyMatchTrends from '@/components/football/KeyMatchTrends'
import MatchRow from '@/components/football/MatchRow'
import PerformanceTrendChart from '@/components/football/PerformanceTrendChart'
import SeasonOverview from '@/components/football/SeasonOverview'
import TeamFilters from '@/components/football/TeamFilters'
import TeamRadarChart from '@/components/football/TeamRadarChart'
import WatchlistButton from '@/components/football/WatchlistButton'

interface TeamPageProps {
  params: { id: string }
  searchParams: { competition?: string; venue?: string }
}

export default async function TeamPage({ params, searchParams }: TeamPageProps) {
  if (!footballDataConfigured()) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <ConnectDataNotice />
      </div>
    )
  }

  const [{ team, error: teamError }, user] = await Promise.all([getTeam(params.id), getCurrentUser()])
  if (!team) {
    if (teamError) {
      return (
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <FetchError message={teamError} />
        </div>
      )
    }
    notFound()
  }

  const season = currentSeason()
  const [
    { rows: seasonMatches, error: seasonError },
    { rows: upcoming, error: upcomingError },
    { standing, error: standingError },
    { byPlayerId: playerStats, error: playerStatsError },
    watched,
  ] = await Promise.all([
    getTeamSeasonMatches(team.id, season),
    getUpcomingMatches(team.id),
    getTeamStanding(team.id),
    getTeamPlayerStats(team.id, season),
    user ? isTeamWatched(user.id, team.id) : Promise.resolve(false),
  ])

  const availableCompetitions = Array.from(
    new Map(
      seasonMatches
        .filter((m): m is typeof m & { competition: NonNullable<(typeof m)['competition']> } => !!m.competition)
        .map((m) => [m.competition.id, { id: m.competition.id, name: m.competition.name }])
    ).values()
  )

  const competitionFilter = searchParams.competition ? Number(searchParams.competition) : null
  const venueFilter = searchParams.venue === 'home' || searchParams.venue === 'away' ? searchParams.venue : null

  const filteredMatches = seasonMatches.filter((m) => {
    if (competitionFilter !== null && m.competition?.id !== competitionFilter) return false
    if (venueFilter === 'home' && m.homeTeam.id !== team.id) return false
    if (venueFilter === 'away' && m.awayTeam.id !== team.id) return false
    return true
  })

  const recent = recentForm(filteredMatches, team.id, 5)
  const overview = computeSeasonOverview(filteredMatches, team.id)
  const { home: homeSplit, away: awaySplit } = computeHomeAwaySplit(filteredMatches, team.id)
  const trends = computeKeyMatchTrends(filteredMatches, team.id, 10)
  const radar = standing ? computeRadarMetrics(standing, homeSplit, awaySplit, recent) : null
  const trendPoints = performanceTrend(filteredMatches, team.id, 10)

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-4">
        {team.crest ? (
          <Image src={team.crest} alt="" width={56} height={56} className="h-14 w-14 object-contain" unoptimized />
        ) : (
          <div className="h-14 w-14 rounded-full bg-raised" />
        )}
        <div className="flex-1">
          <h1 className="font-grotesk text-2xl font-semibold text-ink">{team.name}</h1>
          <p className="text-sm text-muted">
            {team.venue ?? 'Venue unknown'}
            {team.founded ? ` · Founded ${team.founded}` : ''}
          </p>
        </div>
        {user && <WatchlistButton teamId={team.id} teamName={team.name} teamCrest={team.crest} initialWatched={watched} />}
      </div>

      {standingError ? (
        <div className="mt-4">
          <FetchError message={standingError} />
        </div>
      ) : (
        standing && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Link
              href={`/leagues/${standing.competitionCode}`}
              className="rounded-card border border-line bg-panel p-3 text-center hover:border-accent/50"
            >
              <p className="text-xl font-semibold text-ink">#{standing.row.position}</p>
              <p className="text-xs text-muted">{standing.competitionName}</p>
            </Link>
            <div className="rounded-card border border-line bg-panel p-3 text-center">
              <p className="text-xl font-semibold text-ink">{standing.row.points}</p>
              <p className="text-xs text-muted">Points</p>
            </div>
            <div className="rounded-card border border-line bg-panel p-3 text-center">
              <p className="text-xl font-semibold text-ink">
                {standing.row.playedGames > 0 ? Math.round((standing.row.won / standing.row.playedGames) * 100) : 0}%
              </p>
              <p className="text-xs text-muted">Win rate</p>
            </div>
            <div className="rounded-card border border-line bg-panel p-3 text-center">
              <p className="text-xl font-semibold text-ink">{standing.row.playedGames}</p>
              <p className="text-xs text-muted">Matches</p>
            </div>
            <div className="rounded-card border border-line bg-panel p-3 text-center">
              <p className="text-xl font-semibold text-ink">
                {standing.row.goalDifference > 0 ? '+' : ''}
                {standing.row.goalDifference}
              </p>
              <p className="text-xs text-muted">Goal difference</p>
            </div>
          </div>
        )
      )}

      {availableCompetitions.length > 0 && (
        <div className="mt-6">
          <Suspense fallback={null}>
            <TeamFilters competitions={availableCompetitions} />
          </Suspense>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <section className="rounded-card border border-line bg-panel p-5">
            <h2 className="mb-3 font-grotesk text-lg font-semibold text-ink">Form</h2>
            {seasonError ? <FetchError message={seasonError} /> : <FormStrip teamId={team.id} matches={recent} />}
          </section>

          <section className="rounded-card border border-line bg-panel p-5">
            <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Season overview</h2>
            {seasonError ? <FetchError message={seasonError} /> : <SeasonOverview data={overview} />}
          </section>

          <section className="rounded-card border border-line bg-panel p-5">
            <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Home vs away</h2>
            {seasonError ? <FetchError message={seasonError} /> : <HomeAwaySplit home={homeSplit} away={awaySplit} />}
          </section>

          <section className="rounded-card border border-line bg-panel p-5">
            <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Upcoming</h2>
            {upcomingError ? (
              <FetchError message={upcomingError} />
            ) : upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No upcoming fixtures scheduled yet.</p>
            ) : (
              <div className="divide-y divide-line">
                {upcoming.map((m) => (
                  <MatchRow key={m.id} match={m} />
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-card border border-line bg-panel p-5">
            <h2 className="mb-2 font-grotesk text-lg font-semibold text-ink">Team performance</h2>
            {standingError ? (
              <FetchError message={standingError} />
            ) : radar ? (
              <TeamRadarChart metrics={radar} />
            ) : (
              <p className="py-10 text-center text-sm text-muted">
                This team isn&apos;t in one of our tracked competitions&apos; tables right now.
              </p>
            )}
          </section>

          <section className="rounded-card border border-line bg-panel p-5">
            <h2 className="mb-2 font-grotesk text-lg font-semibold text-ink">Performance trend</h2>
            <p className="mb-2 text-xs text-muted/70">Goals scored vs. conceded, last 10 matches</p>
            {seasonError ? <FetchError message={seasonError} /> : <PerformanceTrendChart points={trendPoints} />}
          </section>

          <section className="rounded-card border border-line bg-panel p-5">
            <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Key match trends</h2>
            {seasonError ? <FetchError message={seasonError} /> : <KeyMatchTrends data={trends} />}
          </section>
        </div>
      </div>

      <section className="mt-6 rounded-card border border-line bg-panel p-5">
        <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Squad</h2>
        {playerStatsError ? (
          <FetchError message={playerStatsError} />
        ) : (
          <p className="mb-3 text-xs text-muted/70">
            Goals and appearances aggregated from this season&apos;s matches. A player shows no numbers until the
            sync job has processed one of their matches.
          </p>
        )}
        {team.squad.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">Squad list unavailable.</p>
        ) : (
          <ul className="grid max-h-96 grid-cols-1 divide-y divide-line overflow-y-auto sm:grid-cols-2 sm:gap-x-6 sm:divide-y-0">
            {team.squad.map((p) => {
              const s = playerStats.get(p.id)
              return (
                <li key={p.id} className="flex items-center justify-between border-b border-line py-2 text-sm sm:border-line">
                  <Link href={`/compare?ids=${p.id}`} className="text-ink hover:text-accent">
                    {p.name}
                  </Link>
                  <span className="flex items-center gap-3 text-xs text-muted">
                    <span className="w-10 text-right">{p.position ?? '—'}</span>
                    {s ? (
                      <span className="flex gap-2 tabular-nums">
                        <span title="Appearances">{s.appearances} App</span>
                        <span title="Goals" className="font-semibold text-ink">
                          {s.goals} G
                        </span>
                        {SHOW_CARD_EVENTS && (s.yellow_cards > 0 || s.red_cards > 0) && (
                          <span title="Yellow / red cards">
                            {s.yellow_cards}🟨{s.red_cards > 0 ? ` ${s.red_cards}🟥` : ''}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-muted/50">not synced yet</span>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
