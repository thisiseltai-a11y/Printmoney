import Link from 'next/link'
import { Suspense } from 'react'
import {
  footballDataConfigured,
  getStandings,
  getUpcomingLeagueMatches,
  getMatches,
  SUPPORTED_COMPETITIONS,
} from '@/lib/footballData'
import { currentSeason, isFeaturedMatch } from '@/lib/footballDataSync'
import { computeMatchWinProbability } from '@/lib/matchPrediction'
import { getPolymarketOdds } from '@/lib/polymarket'
import { computeLeagueInsights } from '@/lib/insights'
import { computeLeagueKeyTrends } from '@/lib/teamAnalytics'
import { searchPlayers } from '@/lib/playerStats'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import FetchError from '@/components/football/FetchError'
import StandingsTable from '@/components/football/StandingsTable'
import LeagueSelect from '@/components/football/LeagueSelect'
import FeaturedInsights from '@/components/football/FeaturedInsights'
import TopScorers from '@/components/football/TopScorers'
import KeyMatchTrends from '@/components/football/KeyMatchTrends'
import UpcomingMatchesWidget, { type UpcomingMatch } from '@/components/football/UpcomingMatchesWidget'

export default async function HomePage({ searchParams }: { searchParams: { league?: string } }) {
  const configured = footballDataConfigured()
  if (!configured) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <ConnectDataNotice />
      </div>
    )
  }

  const competition =
    SUPPORTED_COMPETITIONS.find((c) => c.code === searchParams.league?.toUpperCase()) ?? SUPPORTED_COMPETITIONS[0]
  const season = currentSeason()

  const [standings, upcoming, finished, scorers] = await Promise.all([
    getStandings(competition.code),
    getUpcomingLeagueMatches(competition.code, 5),
    getMatches(competition.code, 'FINISHED'),
    searchPlayers({ competitionCode: competition.code, season, sortBy: 'goals', limit: 5 }),
  ])

  const recentFinished = finished.rows
    .slice()
    .sort((a, b) => new Date(b.utcDate).getTime() - new Date(a.utcDate).getTime())
    .slice(0, 10)
  const leagueTrends = computeLeagueKeyTrends(recentFinished)
  const insights = computeLeagueInsights(standings.rows, competition.name)

  const upcomingWithProbability: UpcomingMatch[] = await Promise.all(
    upcoming.rows.slice(0, 12).map(async (match) => {
      const homeRow = standings.rows.find((r) => r.team.id === match.homeTeam.id)
      const awayRow = standings.rows.find((r) => r.team.id === match.awayTeam.id)
      const model = homeRow && awayRow ? computeMatchWinProbability(homeRow, awayRow, standings.rows) : null

      if (isFeaturedMatch(match.homeTeam.name, match.awayTeam.name)) {
        const market = await getPolymarketOdds(match.homeTeam.name, match.awayTeam.name, match.utcDate)
        if (market) {
          return {
            match,
            probability: { homePct: market.homePct, drawPct: market.drawPct, awayPct: market.awayPct },
            source: 'polymarket' as const,
            marketUrl: market.url,
          }
        }
      }
      return { match, probability: model, source: 'model' as const }
    })
  )

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <section className="overflow-hidden rounded-card border border-line bg-gradient-to-br from-panel via-panel to-accent/10 p-8 sm:p-10">
        <h1 className="font-grotesk text-3xl font-bold leading-tight text-ink sm:text-4xl">
          Data-Driven Insights for
          <br />
          <span className="bg-gradient-to-r from-accent to-sky-300 bg-clip-text text-transparent">Smarter Match Analysis</span>
        </h1>
        <p className="mt-3 max-w-xl text-sm text-muted sm:text-base">
          Team form, player stats, match analytics and trends — all in one place.
        </p>

        <form action="/players" method="get" className="mt-6 flex max-w-xl items-center gap-2">
          <input
            type="text"
            name="q"
            placeholder="Search players, teams, leagues or matches…"
            className="field-input w-full"
          />
          <button type="submit" className="shrink-0 rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
            Search
          </button>
        </form>

        <div className="mt-6 flex flex-wrap gap-2">
          {[
            { href: '/matches', label: "Today's Matches" },
            { href: '/players', label: 'Top Scorers' },
            { href: '/matchup', label: 'Matchup Tool' },
            { href: '/leagues', label: 'League Table' },
            { href: '/watchlist', label: 'My Watchlist' },
          ].map((pill) => (
            <Link
              key={pill.href}
              href={pill.href}
              className="rounded-full border border-line bg-raised/80 px-4 py-2 text-xs font-medium text-ink transition hover:border-accent/50 hover:text-accent"
            >
              {pill.label}
            </Link>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Suspense fallback={null}>
          <UpcomingMatchesWidget matches={upcomingWithProbability} />
        </Suspense>

        <section className="rounded-card border border-line bg-panel p-5">
          <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Featured insights</h2>
          <FeaturedInsights insights={insights} />
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-card border border-line bg-panel p-5 lg:col-span-1">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-grotesk text-lg font-semibold text-ink">League overview</h2>
            <Suspense fallback={null}>
              <LeagueSelect
                competitions={SUPPORTED_COMPETITIONS.map((c) => ({ code: c.code, name: c.name }))}
                paramName="league"
              />
            </Suspense>
          </div>
          {standings.error ? <FetchError message={standings.error} /> : <StandingsTable rows={standings.rows.slice(0, 8)} />}
          <Link href={`/leagues/${competition.code}`} className="mt-3 block text-right text-sm font-medium text-accent hover:underline">
            Full table →
          </Link>
        </section>

        <section className="rounded-card border border-line bg-panel p-5">
          <h2 className="mb-2 font-grotesk text-lg font-semibold text-ink">Top scorers</h2>
          <p className="mb-2 text-xs text-muted/70">{competition.name}, this season</p>
          {scorers.error ? <FetchError message={scorers.error} /> : <TopScorers rows={scorers.rows} />}
        </section>

        <section className="rounded-card border border-line bg-panel p-5">
          <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Key match trends</h2>
          <KeyMatchTrends data={leagueTrends} />
        </section>
      </div>
    </div>
  )
}
