import Link from 'next/link'
import { Radio, Trophy, MessagesSquare } from 'lucide-react'
import {
  footballDataConfigured,
  getStandings,
  getUpcomingLeagueMatches,
  getRecentFinishedMatches,
  getLiveMatches,
  getMatch,
  SUPPORTED_COMPETITIONS,
} from '@/lib/footballData'
import { currentSeason } from '@/lib/footballDataSync'
import { computeLeagueInsights } from '@/lib/insights'
import { buildStandingsInsight } from '@/lib/teamAnalytics'
import { searchPlayers } from '@/lib/playerStats'
import {
  ensurePredictionsForMatch,
  resolveMatchPredictions,
  getPredictionsForMatches,
  getPredictionParticipationBatch,
  getUserVotesBatch,
  getOpenStandalonePredictions,
} from '@/lib/predictions'
import { ensureSeasonPredictionsFresh, GENERATION_COMPETITIONS } from '@/lib/predictionGeneration'
import { discoveryScore, MIN_VOTES_FOR_TRENDING } from '@/lib/discoveryRanking'
import { getCurrentUser } from '@/lib/supabase/server'
import { getActiveRooms } from '@/lib/chat'
import { getLeaderboard } from '@/lib/userProfiles'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import FetchError from '@/components/football/FetchError'
import StandingsTable from '@/components/football/StandingsTable'
import LeagueSelect from '@/components/football/LeagueSelect'
import FeaturedInsights from '@/components/football/FeaturedInsights'
import TopScorers from '@/components/football/TopScorers'
import MatchRow from '@/components/football/MatchRow'
import LiveMatchesRail from '@/components/football/LiveMatchesRail'
import PredictionCard from '@/components/predictions/PredictionCard'
import TrendingHero from '@/components/predictions/TrendingHero'
import DebateCard from '@/components/predictions/DebateCard'
import ResolvedCard from '@/components/predictions/ResolvedCard'
import { SITE_NAME, SITE_TAGLINE, SITE_TAGLINE_ACCENT, SITE_SUBTAGLINE } from '@/config/site'

function buildFilters(seasonHref: string) {
  return [
    { href: '/', label: 'Discover', active: true },
    { href: '/live', label: 'Live' },
    { href: '/upcoming', label: 'Upcoming' },
    { href: '/players', label: 'Players' },
    { href: seasonHref, label: 'Season' },
  ]
}

// One representative question per match on the Discover grid (the match
// page's Predictions tab shows all of them) — varied so the feed doesn't
// repeat the same template for every card.
function pickFeaturedTemplate(index: number): string {
  return index === 0 ? 'match_winner' : 'over_2_5'
}

// Without this, Next statically prerenders the homepage once at build time
// and serves that frozen snapshot on every request — even though its data
// (predictions, standings, live matches) changes constantly. This page
// happened to have no dynamic-API usage visible to Next's static-generation
// pass, so it slipped through as "static" while every other data-driven
// page here already opts out explicitly.
export const dynamic = 'force-dynamic'

export default async function DiscoverPage({ searchParams }: { searchParams: { league?: string } }) {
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
  const user = await getCurrentUser()

  const [standings, upcoming, recentFinished, live, scorers, activeRooms, leaderboard] = await Promise.all([
    getStandings(competition.code),
    getUpcomingLeagueMatches(competition.code, 10),
    getRecentFinishedMatches(competition.code, 5),
    getLiveMatches(),
    searchPlayers({ competitionCode: competition.code, season, sortBy: 'goals', limit: 5 }),
    getActiveRooms(5),
    getLeaderboard(5),
  ])

  const insights = computeLeagueInsights(standings.rows, competition.name)

  // Lightweight insight for match_winner cards on this grid — standings-only
  // (no head-to-head), built from the `standings.rows` already fetched above
  // for this competition. Zero extra network/DB calls.
  const standingsRowByTeamId = new Map(standings.rows.map((row) => [row.team.id, row]))
  function matchWinnerInsight(match: { homeTeam: { id: number; name: string; shortName?: string | null }; awayTeam: { id: number; name: string; shortName?: string | null } }, templateKey: string | null) {
    if (templateKey !== 'match_winner') return null
    return buildStandingsInsight(
      standingsRowByTeamId.get(match.homeTeam.id),
      standingsRowByTeamId.get(match.awayTeam.id),
      match.homeTeam.shortName ?? match.homeTeam.name,
      match.awayTeam.shortName ?? match.awayTeam.name
    )
  }

  // Upcoming predictions: generate (idempotent) + pick one featured
  // question per match. Batched below (one query per step across all
  // matches) instead of one query per match — this used to be the slowest
  // part of the page, since it was doing 3-4 sequential round trips for
  // each of up to 6 matches.
  const upcomingMatches = upcoming.rows.slice(0, 6)
  await Promise.all(upcomingMatches.map((match) => ensurePredictionsForMatch(match, competition.code).catch(() => {})))
  const upcomingPredictionsByMatch = await getPredictionsForMatches(upcomingMatches.map((m) => m.id))
  const featuredByMatch = upcomingMatches
    .map((match, i) => {
      const predictions = upcomingPredictionsByMatch.get(match.id) ?? []
      const featured = predictions.find((p) => p.templateKey === pickFeaturedTemplate(i)) ?? predictions[0]
      return featured ? { match, prediction: featured } : null
    })
    .filter((c): c is NonNullable<typeof c> => !!c)
  const featuredIds = featuredByMatch.map((c) => c.prediction.id)
  const [upcomingParticipation, upcomingUserVotes] = await Promise.all([
    getPredictionParticipationBatch(featuredIds),
    user ? getUserVotesBatch(featuredIds, user.id) : Promise.resolve(new Map<number, number>()),
  ])
  const upcomingCardsFiltered = featuredByMatch.map(({ match, prediction }) => ({
    match,
    prediction,
    participation: upcomingParticipation.get(prediction.id) ?? { tallies: [], totalVotes: 0 },
    userVoteOptionId: upcomingUserVotes.get(prediction.id) ?? null,
  }))

  // Match predictions are ordered strictly by kickoff — soonest first —
  // which is what visitors scanning "what's coming up" expect. The old
  // discoveryScore blend (participation + urgency + recency) capped urgency
  // at 1.0 for anything within 48 hours, so two near-term matches could tie
  // and get reordered by recency/participation instead, putting a later
  // match ahead of an earlier one. Real participation only breaks a tie
  // between matches kicking off at the exact same time — never a
  // fabricated popularity order. It's still not labeled "trending" below
  // unless it actually has real participation.
  const trending = upcomingCardsFiltered
    .slice()
    .sort((a, b) => {
      const kickoffDiff = new Date(a.match.utcDate).getTime() - new Date(b.match.utcDate).getTime()
      return kickoffDiff !== 0 ? kickoffDiff : b.participation.totalVotes - a.participation.totalVotes
    })
  const [heroCard, ...restTrending] = trending
  const heroIsTrending = (heroCard?.participation.totalVotes ?? 0) >= MIN_VOTES_FOR_TRENDING
  // Real comment count only — from the same active-rooms data the "Active
  // Discussions" rail already fetched, never a separate guess. A match
  // with no discussion yet (or none in the last 2 weeks) just shows 0.
  const heroCommentCount =
    (heroCard && activeRooms.find((r) => r.subjectType === 'match' && r.subjectId === String(heroCard.match.id))?.messageCount) ?? 0

  // Recently resolved predictions, for the "Recently Resolved" preview.
  // Reuses `recentFinished.rows` fetched above instead of a helper that
  // would re-fetch the same football-data.org endpoint a second time —
  // one fewer call against the free tier's 10-req/min limit per render.
  await Promise.all(recentFinished.rows.map((m) => resolveMatchPredictions(m).catch(() => {})))
  const recentMatches = recentFinished.rows.slice(0, 4)
  const resolvedPredictionsByMatch = await getPredictionsForMatches(recentMatches.map((m) => m.id))
  const resolvedByMatch = recentMatches
    .map((match) => {
      const predictions = resolvedPredictionsByMatch.get(match.id) ?? []
      const resolved = predictions.find((p) => p.status === 'resolved' && p.templateKey === 'match_winner')
      return resolved ? { match, prediction: resolved } : null
    })
    .filter((c): c is NonNullable<typeof c> => !!c)
  const resolvedParticipation = await getPredictionParticipationBatch(resolvedByMatch.map((c) => c.prediction.id))
  const resolvedCards = resolvedByMatch.map(({ match, prediction }) => ({
    match,
    prediction,
    participation: resolvedParticipation.get(prediction.id) ?? { tallies: [], totalVotes: 0 },
  }))

  // Standalone (non-match) debates — league winner/top-four/relegation/
  // rivalry/milestone predictions from the generation engine. The
  // freshness check is a cheap backstop between daily cron runs, not a
  // per-request regeneration.
  await ensureSeasonPredictionsFresh().catch(() => {})
  const standalonePredictions = await getOpenStandalonePredictions(40).catch(() => [])
  const standaloneIds = standalonePredictions.map((p) => p.id)
  const [standaloneParticipation, standaloneUserVotes] = await Promise.all([
    getPredictionParticipationBatch(standaloneIds),
    user ? getUserVotesBatch(standaloneIds, user.id) : Promise.resolve(new Map<number, number>()),
  ])
  // Featured (editorial) picks always lead, clearly distinct from the rest —
  // which are ranked by the same real-signal score as match predictions
  // (participation, deadline, recency), never a fabricated popularity order.
  // A brand-new question with zero votes just shows "0 votes" via
  // PredictionCard's own honest empty state, and the section heading below
  // only claims "Popular" when something shown actually has real votes.
  const featuredDebates = standalonePredictions.filter((p) => p.featured)
  const rankedDebates = standalonePredictions
    .filter((p) => !p.featured)
    .slice()
    .sort(
      (a, b) =>
        discoveryScore({ totalVotes: standaloneParticipation.get(b.id)?.totalVotes ?? 0, closesAt: b.closesAt, createdAt: b.createdAt }) -
        discoveryScore({ totalVotes: standaloneParticipation.get(a.id)?.totalVotes ?? 0, closesAt: a.closesAt, createdAt: a.createdAt })
    )
  const popularDebates = rankedDebates.slice(0, 6)
  const debatesToShow = [...featuredDebates, ...popularDebates]
  const hasGenuinelyPopularDebates = popularDebates.some((p) => (standaloneParticipation.get(p.id)?.totalVotes ?? 0) >= MIN_VOTES_FOR_TRENDING)
  const debatesHeading = featuredDebates.length > 0 || hasGenuinelyPopularDebates ? 'Popular Football Debates' : 'Football Debates'

  // Crest/name lookup for standalone debates, which can reference a team in
  // either generation competition regardless of the page's selected league
  // filter. Both tables are already cached ~10 min by getStandings, so this
  // is cheap even when it duplicates the `standings` fetch above.
  const standingsByCode = new Map(
    GENERATION_COMPETITIONS.map((code) => [code, code === competition.code ? standings : null] as const)
  )
  await Promise.all(
    GENERATION_COMPETITIONS.filter((code) => !standingsByCode.get(code)).map(async (code) => {
      standingsByCode.set(code, await getStandings(code))
    })
  )
  const debateTeamLookup = new Map<
    number,
    { name: string; shortName: string | null; crest: string | null; competitionCode: string }
  >()
  for (const code of GENERATION_COMPETITIONS) {
    const rows = standingsByCode.get(code)?.rows ?? []
    for (const row of rows) {
      debateTeamLookup.set(row.team.id, {
        name: row.team.name,
        shortName: row.team.shortName ?? null,
        crest: row.team.crest,
        competitionCode: code,
      })
    }
  }
  const competitionNameByCode = new Map(SUPPORTED_COMPETITIONS.map((c) => [c.code, c.name]))

  const roomsWithTitles = await Promise.all(
    activeRooms.map(async (r) => {
      if (r.subjectType === 'match') {
        const { match } = await getMatch(r.subjectId)
        return match ? { ...r, title: `${match.homeTeam.name} vs ${match.awayTeam.name}`, href: `/matches/${r.subjectId}?tab=chat` } : null
      }
      return { ...r, title: null, href: `/predictions/${r.subjectId}` }
    })
  )

  const filters = buildFilters(`/leagues/${competition.code}`)

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-8 sm:px-6">
      <section className="relative overflow-hidden rounded-card border border-line bg-bg px-5 py-4 sm:px-10 sm:py-14">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at 15% 10%, rgba(59,130,246,0.22), transparent 60%)' }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-2/3 sm:w-1/2"
          style={{
            background:
              'linear-gradient(115deg, transparent 46%, rgba(59,130,246,0.35) 49%, rgba(59,130,246,0.08) 52%, transparent 56%)',
          }}
        />
        <div className="relative">
          <h1 className="font-grotesk text-xl font-extrabold leading-tight text-ink sm:text-4xl">
            {SITE_TAGLINE} <span className="text-accent">{SITE_TAGLINE_ACCENT}</span>
          </h1>
          <p className="mt-1 text-xs text-muted sm:mt-2 sm:text-base">{SITE_SUBTAGLINE}</p>
        </div>
      </section>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {filters.map((f) => (
          <Link
            key={f.label}
            href={f.href}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition ${
              f.active ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-raised/60 text-muted hover:text-ink'
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h2 className="font-grotesk text-base font-semibold text-ink sm:text-lg">Predictions — {competition.name}</h2>
        <LeagueSelect competitions={SUPPORTED_COMPETITIONS.map((c) => ({ code: c.code, name: c.name }))} paramName="league" />
      </div>

      {standings.error && <div className="mt-3"><FetchError message={standings.error} /></div>}
      {upcoming.error && <div className="mt-3"><FetchError message={upcoming.error} /></div>}

      {!heroCard ? (
        <p className="mt-4 rounded-card border border-line bg-panel px-4 py-10 text-center text-sm text-muted">
          No upcoming fixtures in the next 10 days for {competition.name}.
        </p>
      ) : (
        <div className="mt-3">
          <TrendingHero
            match={heroCard.match}
            competitionName={competition.name}
            prediction={heroCard.prediction}
            participation={heroCard.participation}
            userVoteOptionId={heroCard.userVoteOptionId}
            isAuthenticated={!!user}
            path="/"
            commentCount={heroCommentCount}
            isTrending={heroIsTrending}
            insight={matchWinnerInsight(heroCard.match, heroCard.prediction.templateKey)}
          />
          {restTrending.length > 0 && (
            <>
              <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-muted/70">More Predictions</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {restTrending.map(({ match, prediction, participation, userVoteOptionId }, i) => (
                  <div key={prediction.id} className={i > 1 ? 'hidden sm:block' : ''}>
                    <PredictionCard
                      prediction={prediction}
                      participation={participation}
                      userVoteOptionId={userVoteOptionId}
                      isAuthenticated={!!user}
                      path="/"
                      href={`/matches/${match.id}`}
                      compact
                      matchContext={{
                        homeTeam: match.homeTeam,
                        awayTeam: match.awayTeam,
                        competitionName: competition.name,
                        kickoff: match.utcDate,
                      }}
                      insight={matchWinnerInsight(match, prediction.templateKey)}
                    />
                  </div>
                ))}
              </div>
            </>
          )}
          {restTrending.length > 0 && (
            <Link href="/upcoming" className="mt-3 block text-right text-xs font-medium text-accent hover:underline sm:hidden">
              View All →
            </Link>
          )}
        </div>
      )}

      {(live.rows.length > 0 || upcomingMatches.length > 0) && (
        <section className="mt-5 rounded-card border border-line bg-panel p-3 sm:p-5">
          {live.rows.length > 0 && (
            <>
              <div className="mb-1 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Radio className="h-3.5 w-3.5 text-live" /> Live Now
                </h2>
                <Link href="/live" className="text-xs font-medium text-accent hover:underline">
                  View all →
                </Link>
              </div>
              <div className="divide-y divide-line">
                <LiveMatchesRail initialRows={live.rows} limit={2} compact />
              </div>
            </>
          )}

          {upcomingMatches.length > 0 && (
            <>
              <div className={`mb-1 flex items-center justify-between ${live.rows.length > 0 ? 'mt-3 border-t border-line pt-3' : ''}`}>
                <h2 className="text-sm font-semibold text-ink">Next Up</h2>
                <Link href="/upcoming" className="text-xs font-medium text-accent hover:underline">
                  View all →
                </Link>
              </div>
              <MatchRow match={upcomingMatches[0]} compact />
            </>
          )}
        </section>
      )}

      <section className="mt-5">
        <div className="mb-2">
          <h2 className="font-grotesk text-base font-semibold text-ink sm:text-lg">{debatesHeading}</h2>
          <p className="mt-0.5 text-xs text-muted/70">Football&apos;s biggest questions. What&apos;s your take?</p>
        </div>
        {debatesToShow.length === 0 ? (
          <p className="rounded-card border border-line bg-panel px-4 py-10 text-center text-sm text-muted">
            No standalone debates yet — check back soon, or vote on a match prediction above to start one trending.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {debatesToShow.map((prediction, i) => {
              const team = prediction.relatedTeamId ? debateTeamLookup.get(prediction.relatedTeamId) ?? null : null
              return (
                <div key={prediction.id} className={i > 1 ? 'hidden sm:block' : ''}>
                  <DebateCard
                    prediction={prediction}
                    participation={standaloneParticipation.get(prediction.id) ?? { tallies: [], totalVotes: 0 }}
                    userVoteOptionId={standaloneUserVotes.get(prediction.id) ?? null}
                    isAuthenticated={!!user}
                    path="/"
                    team={team}
                    competitionName={team ? competitionNameByCode.get(team.competitionCode) ?? null : null}
                  />
                </div>
              )
            })}
          </div>
        )}
      </section>

      {resolvedCards.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-2 font-grotesk text-base font-semibold text-ink sm:text-lg">Recently Resolved</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {resolvedCards.map(({ match, prediction, participation }, i) => (
              <div key={prediction.id} className={i > 1 ? 'hidden sm:block' : ''}>
                <ResolvedCard
                  prediction={prediction}
                  participation={participation}
                  crest={match.homeTeam.crest}
                  href={`/matches/${match.id}`}
                />
              </div>
            ))}
          </div>
          {resolvedCards.length > 1 && (
            <Link href="/results" className="mt-3 block text-right text-xs font-medium text-accent hover:underline sm:hidden">
              View All →
            </Link>
          )}
        </section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-card border border-line bg-panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-grotesk text-lg font-semibold text-ink">
              <MessagesSquare className="h-4 w-4 text-accent" /> Active Discussions
            </h2>
            <Link href="/community" className="text-xs font-medium text-accent hover:underline">
              View all →
            </Link>
          </div>
          {roomsWithTitles.filter((r): r is NonNullable<typeof r> => !!r).length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Start the conversation. Football is better when fans disagree.</p>
          ) : (
            <div className="divide-y divide-line">
              {roomsWithTitles
                .filter((r): r is NonNullable<typeof r> => !!r)
                .map((r) => (
                  <Link
                    key={`${r.subjectType}-${r.subjectId}`}
                    href={r.href}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-accent"
                  >
                    <span className="truncate text-ink">{r.title ?? 'Prediction discussion'}</span>
                    <span className="shrink-0 text-xs text-muted">{r.messageCount} comments</span>
                  </Link>
                ))}
            </div>
          )}
        </section>

        <section className="rounded-card border border-line bg-panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-grotesk text-lg font-semibold text-ink">
              <Trophy className="h-4 w-4 text-achievement" /> Leaderboard
            </h2>
            <Link href="/leaderboard" className="text-xs font-medium text-accent hover:underline">
              View all →
            </Link>
          </div>
          {leaderboard.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Become a founding predictor. Build your record and earn your place.</p>
          ) : (
            <div className="divide-y divide-line">
              {leaderboard.map((row, i) => (
                <Link key={row.userId} href={`/u/${row.username}`} className="flex items-center gap-3 py-2.5 text-sm hover:text-accent">
                  <span className="w-5 shrink-0 font-semibold text-muted">{i + 1}</span>
                  <span className="flex-1 truncate text-ink">{row.username}</span>
                  <span className="shrink-0 text-xs text-muted">{row.correct}/{row.resolved}</span>
                  <span className="w-10 shrink-0 text-right font-semibold text-good">{row.accuracyPct}%</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-card border border-line bg-panel p-5 lg:col-span-1">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-grotesk text-base font-semibold text-ink">League standings</h2>
          </div>
          {standings.error ? <FetchError message={standings.error} /> : <StandingsTable rows={standings.rows.slice(0, 8)} />}
          <Link href={`/leagues/${competition.code}`} className="mt-3 block text-right text-sm font-medium text-accent hover:underline">
            Full table →
          </Link>
        </section>

        <section className="rounded-card border border-line bg-panel p-5">
          <h2 className="mb-2 font-grotesk text-base font-semibold text-ink">Top scorers</h2>
          <p className="mb-2 text-xs text-muted/70">{competition.name}, this season</p>
          {scorers.error ? <FetchError message={scorers.error} /> : <TopScorers rows={scorers.rows} />}
        </section>

        <section className="rounded-card border border-line bg-panel p-5">
          <h2 className="mb-4 font-grotesk text-base font-semibold text-ink">Historical insights</h2>
          <p className="mb-2 text-xs text-muted/70">From this season&apos;s real stats — not a prediction.</p>
          <FeaturedInsights insights={insights} />
        </section>
      </div>

      {!user && (
        <section className="mt-6 flex flex-col items-center justify-between gap-4 rounded-card border border-line bg-raised/60 px-6 py-6 sm:flex-row">
          <div>
            <h2 className="font-grotesk text-lg font-semibold text-ink">Join the {SITE_NAME} community</h2>
            <p className="mt-1 text-sm text-muted">
              Make free predictions, build your record, discuss football, compete with friends — and prove what you
              know.
            </p>
          </div>
          <Link
            href="/signup"
            className="shrink-0 rounded-sm bg-accent px-5 py-2.5 text-sm font-semibold text-bg transition hover:opacity-90"
          >
            Create free account
          </Link>
        </section>
      )}
    </div>
  )
}
