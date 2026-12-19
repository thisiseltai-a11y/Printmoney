import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { footballDataConfigured, getMatch, getTeamSeasonMatches, getTeamStanding, shortTeamName } from '@/lib/footballData'
import { currentSeason } from '@/lib/footballDataSync'
import { computeHomeAwaySplit, computeSeasonOverview, recentForm, buildHeadToHeadInsight, ordinal } from '@/lib/teamAnalytics'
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
import MatchTimeline from '@/components/football/MatchTimeline'
import MatchLineups from '@/components/football/MatchLineups'
import MatchTabs from '@/components/football/MatchTabs'
import TeamHeadToHead, { type HeadToHeadTeam } from '@/components/football/TeamHeadToHead'
import PredictionCard from '@/components/predictions/PredictionCard'
import ChatRoom from '@/components/chat/ChatRoom'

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

  const overviewContent = (
    <>
      {hasEvents && (
        <section className="rounded-card border border-line bg-panel p-6">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <span aria-hidden>⚽</span> Match events
          </h2>
          <p className="mt-1 text-xs text-muted">
            {isLive ? 'Live goals, cards and substitutions.' : 'Goals, cards and substitutions.'} This data source
            doesn&apos;t provide possession or shot stats for any match.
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

      {!hasEvents && (
        <section className="rounded-card border border-line bg-panel p-6 text-center text-sm text-muted">
          Match details will appear here once the fixture is underway. Make your predictions in the meantime.
        </section>
      )}
    </>
  )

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
  )

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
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
        <TeamHeader team={match.homeTeam} position={homeStanding.standing?.row.position ?? null} />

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
            {isLive ? (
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
            ) : isFinished ? (
              'Full time'
            ) : (
              match.status
            )}
          </span>
        </div>

        <TeamHeader team={match.awayTeam} position={awayStanding.standing?.row.position ?? null} />
      </div>

      <div className="mt-6">
        <MatchTabs
          overview={overviewContent}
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
    </div>
  )
}

function TeamHeader({
  team,
  position,
}: {
  team: { id: number; name: string; shortName?: string | null; crest: string | null }
  // The team's current position in whichever of our 3 tracked competitions
  // it's found in (see getTeamStanding) — null if the fetch failed or the
  // team isn't in any of them (e.g. a lower-tier side, or a competition we
  // don't track), in which case no badge is shown rather than a guess.
  position?: number | null
}) {
  return (
    <Link
      href={`/teams/${team.id}`}
      className="flex w-20 shrink-0 flex-col items-center gap-2 hover:opacity-80 sm:w-28 sm:gap-3"
    >
      {team.crest ? (
        <Image src={team.crest} alt="" width={56} height={56} className="h-10 w-10 object-contain sm:h-14 sm:w-14" unoptimized />
      ) : (
        <div className="h-10 w-10 rounded-full bg-raised sm:h-14 sm:w-14" />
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
