import { notFound } from 'next/navigation'
import { footballDataConfigured, getMatch, getTeamSeasonMatches, getTeamStanding, shortTeamName } from '@/lib/footballData'
import { currentSeason } from '@/lib/footballDataSync'
import { computeHomeAwaySplit, computeSeasonOverview, recentForm, buildHeadToHeadInsight } from '@/lib/teamAnalytics'
import {
  ensurePredictionsForMatch,
  resolveMatchPredictions,
  getPredictionsForMatch,
  getPredictionParticipation,
  getUserVote,
  shortenMatchOptions,
} from '@/lib/predictions'
import { ensureDiscussionRoom, getRoomMessages } from '@/lib/chat'
import { getCurrentUser } from '@/lib/supabase/server'
import { getUsername } from '@/lib/userProfiles'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import FetchError from '@/components/football/FetchError'
import LiveMatchView from '@/components/football/LiveMatchView'
import TeamHeadToHead, { type HeadToHeadTeam } from '@/components/football/TeamHeadToHead'
import PredictionCard from '@/components/predictions/PredictionCard'
import ChatRoom from '@/components/chat/ChatRoom'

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

  const isFinished = match.status === 'FINISHED'
  const path = `/matches/${params.id}`

  const [user, season] = await Promise.all([getCurrentUser(), Promise.resolve(currentSeason())])
  const username = user ? await getUsername(user.id) : null

  // Idempotent — generates predictions the first time this match is
  // viewed and resolves them once it's finished, without needing a
  // frequent background job (see lib/predictions.ts).
  try {
    // competitionCode isn't returned on a single match's own detail fetch
    // (only `competition.name`/`id`) — null is fine here, it's purely
    // informational on the predictions row, never used for resolution.
    await ensurePredictionsForMatch(match, null)
    if (isFinished) await resolveMatchPredictions(match)
  } catch {
    // best-effort — never block the page on this
  }

  const predictions = await getPredictionsForMatch(match.id)
  const predictionData = await Promise.all(
    predictions.map(async (p) => ({
      prediction: p,
      participation: await getPredictionParticipation(p.id),
      userVoteOptionId: user ? await getUserVote(p.id, user.id) : null,
    }))
  )

  const roomId = await ensureDiscussionRoom('match', match.id)
  const messages = roomId ? await getRoomMessages(roomId, 50) : []

  const winnerPrediction = predictionData.find((pd) => pd.prediction.templateKey === 'match_winner')
  const myPredictionLabel = winnerPrediction?.userVoteOptionId
    ? winnerPrediction.prediction.options.find((o) => o.id === winnerPrediction.userVoteOptionId)?.label ?? null
    : null

  const [homeSeason, awaySeason, homeStanding, awayStanding] = await Promise.all([
    getTeamSeasonMatches(match.homeTeam.id, season),
    getTeamSeasonMatches(match.awayTeam.id, season),
    getTeamStanding(match.homeTeam.id),
    getTeamStanding(match.awayTeam.id),
  ])

  let headToHead: { home: HeadToHeadTeam; away: HeadToHeadTeam } | null = null
  if (homeSeason.rows.length > 0 || awaySeason.rows.length > 0) {
    const homeSplit = computeHomeAwaySplit(homeSeason.rows, match.homeTeam.id)
    const awaySplit = computeHomeAwaySplit(awaySeason.rows, match.awayTeam.id)
    headToHead = {
      home: {
        id: match.homeTeam.id,
        name: match.homeTeam.name,
        shortName: match.homeTeam.shortName ?? null,
        crest: match.homeTeam.crest,
        recent: recentForm(homeSeason.rows, match.homeTeam.id, 5),
        overview: computeSeasonOverview(homeSeason.rows, match.homeTeam.id),
        venueSplit: homeSplit.home,
        venueLabel: 'Home',
      },
      away: {
        id: match.awayTeam.id,
        name: match.awayTeam.name,
        shortName: match.awayTeam.shortName ?? null,
        crest: match.awayTeam.crest,
        recent: recentForm(awaySeason.rows, match.awayTeam.id, 5),
        overview: computeSeasonOverview(awaySeason.rows, match.awayTeam.id),
        venueSplit: awaySplit.away,
        venueLabel: 'Away',
      },
    }
  }

  // Reuses the exact same overview/venueSplit numbers just computed above
  // for the Team Comparison block — no extra fetch. headToHeadMatches is
  // filtered from the home team's own season-match list already in memory.
  const matchInsight = headToHead
    ? buildHeadToHeadInsight({
        homeLabel: shortTeamName(match.homeTeam),
        awayLabel: shortTeamName(match.awayTeam),
        homeOverview: headToHead.home.overview,
        awayOverview: headToHead.away.overview,
        homeVenueSplit: headToHead.home.venueSplit,
        awayVenueSplit: headToHead.away.venueSplit,
        homeTeamId: match.homeTeam.id,
        headToHeadMatches: homeSeason.rows.filter(
          (m) =>
            m.status === 'FINISHED' &&
            ((m.homeTeam.id === match.homeTeam.id && m.awayTeam.id === match.awayTeam.id) ||
              (m.homeTeam.id === match.awayTeam.id && m.awayTeam.id === match.homeTeam.id))
        ),
      })
    : null

  const predictionsContent = (
    <div className="space-y-4">
      {predictionData.length === 0 ? (
        <p className="rounded-card border border-line bg-panel px-4 py-10 text-center text-sm text-muted">
          No predictions available for this match yet.
        </p>
      ) : (
        predictionData.map(({ prediction, participation, userVoteOptionId }) => (
          <div key={prediction.id} className="rounded-card border border-line bg-panel p-4">
            <PredictionCard
              prediction={{ ...prediction, options: shortenMatchOptions(prediction.options, match.homeTeam, match.awayTeam) }}
              participation={participation}
              userVoteOptionId={userVoteOptionId}
              isAuthenticated={!!user}
              path={path}
              insight={prediction.templateKey === 'match_winner' ? matchInsight : null}
            />
          </div>
        ))
      )}
    </div>
  )

  const statsContent = (
    <section className="rounded-card border border-line bg-panel p-6">
      <h2 className="text-sm font-semibold text-ink">Team comparison</h2>
      <p className="mt-1 text-xs text-muted">
        {isFinished ? "Both teams' form this season." : 'Pre-match form for both teams this season.'} This data source
        doesn&apos;t track possession or shot counts, so the comparison below is based on season form instead.
      </p>
      <div className="mt-4">
        {headToHead ? (
          <TeamHeadToHead home={headToHead.home} away={headToHead.away} />
        ) : (
          <p className="py-6 text-center text-sm text-muted">Not enough synced data yet to compare these teams.</p>
        )}
      </div>
    </section>
  )

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <LiveMatchView
        initialMatch={match}
        homePosition={homeStanding.standing?.row.position ?? null}
        awayPosition={awayStanding.standing?.row.position ?? null}
        predictions={predictionsContent}
        stats={statsContent}
        chat={
          roomId ? (
            <ChatRoom
              roomId={roomId}
              initialMessages={messages}
              isAuthenticated={!!user}
              predictionLabel={myPredictionLabel}
              path={path}
              viewer={user && username ? { userId: user.id, username } : null}
            />
          ) : (
            <p className="text-sm text-muted">Chat isn&apos;t available right now.</p>
          )
        }
      />
    </div>
  )
}
