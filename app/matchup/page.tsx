import { Suspense } from 'react'
import {
  footballDataConfigured,
  getStandings,
  getTeamSeasonMatches,
  getTeamStanding,
  SUPPORTED_COMPETITIONS,
} from '@/lib/footballData'
import { currentSeason } from '@/lib/footballDataSync'
import { computeHomeAwaySplit, computeSeasonOverview, recentForm } from '@/lib/teamAnalytics'
import { computeMatchWinProbability } from '@/lib/matchPrediction'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import MatchupTeamPicker from '@/components/football/MatchupTeamPicker'
import TeamHeadToHead, { type HeadToHeadTeam } from '@/components/football/TeamHeadToHead'
import PercentageBars from '@/components/predictions/PercentageBars'

export default async function MatchupPage({ searchParams }: { searchParams: { home?: string; away?: string } }) {
  if (!footballDataConfigured()) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <ConnectDataNotice />
      </div>
    )
  }

  const results = await Promise.all(SUPPORTED_COMPETITIONS.map((c) => getStandings(c.code)))
  const byTeamId = new Map<number, { id: number; name: string; shortName?: string | null; crest: string | null }>()
  for (const { rows } of results) {
    for (const row of rows) {
      if (!byTeamId.has(row.team.id)) byTeamId.set(row.team.id, row.team)
    }
  }
  const teams = Array.from(byTeamId.values()).sort((a, b) => a.name.localeCompare(b.name))

  const homeId = searchParams.home ? Number(searchParams.home) : null
  const awayId = searchParams.away ? Number(searchParams.away) : null

  let comparison: { home: HeadToHeadTeam; away: HeadToHeadTeam } | null = null
  let probability: ReturnType<typeof computeMatchWinProbability> = null

  if (homeId && awayId && homeId !== awayId && byTeamId.has(homeId) && byTeamId.has(awayId)) {
    const season = currentSeason()
    const [homeSeason, awaySeason, homeStanding, awayStanding] = await Promise.all([
      getTeamSeasonMatches(homeId, season),
      getTeamSeasonMatches(awayId, season),
      getTeamStanding(homeId),
      getTeamStanding(awayId),
    ])

    const homeTeam = byTeamId.get(homeId)!
    const awayTeam = byTeamId.get(awayId)!
    const homeSplit = computeHomeAwaySplit(homeSeason.rows, homeId)
    const awaySplit = computeHomeAwaySplit(awaySeason.rows, awayId)

    comparison = {
      home: {
        id: homeId,
        name: homeTeam.name,
        shortName: homeTeam.shortName ?? null,
        crest: homeTeam.crest,
        recent: recentForm(homeSeason.rows, homeId, 5),
        overview: computeSeasonOverview(homeSeason.rows, homeId),
        venueSplit: homeSplit.home,
        venueLabel: 'Home',
      },
      away: {
        id: awayId,
        name: awayTeam.name,
        shortName: awayTeam.shortName ?? null,
        crest: awayTeam.crest,
        recent: recentForm(awaySeason.rows, awayId, 5),
        overview: computeSeasonOverview(awaySeason.rows, awayId),
        venueSplit: awaySplit.away,
        venueLabel: 'Away',
      },
    }

    if (
      homeStanding.standing &&
      awayStanding.standing &&
      homeStanding.standing.competitionCode === awayStanding.standing.competitionCode
    ) {
      probability = computeMatchWinProbability(homeStanding.standing.row, awayStanding.standing.row, homeStanding.standing.table)
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Matchup tool</h1>
      <p className="mt-1 text-sm text-muted">Compare any two teams&apos; season form head-to-head.</p>

      <div className="mt-6">
        <Suspense fallback={null}>
          <MatchupTeamPicker teams={teams} />
        </Suspense>
      </div>

      {comparison ? (
        <section className="mt-6 rounded-card border border-line bg-panel p-6">
          {probability && (
            <div className="mb-6">
              <PercentageBars
                options={[
                  { label: comparison.home.name.split(' ')[0], pct: probability.homePct },
                  { label: 'Draw', pct: probability.drawPct },
                  { label: comparison.away.name.split(' ')[0], pct: probability.awayPct },
                ]}
                caption="Estimated from this season's stats — not a community prediction or betting odds"
              />
            </div>
          )}
          <TeamHeadToHead home={comparison.home} away={comparison.away} />
        </section>
      ) : (
        <p className="mt-10 py-10 text-center text-sm text-muted">Pick two teams to compare their season form.</p>
      )}
    </div>
  )
}
