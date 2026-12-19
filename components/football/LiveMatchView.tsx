'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TERMINAL_STATUSES, shortTeamName, type Match } from '@/lib/footballData'
import { SHOW_CARD_EVENTS, SHOW_SUBSTITUTION_EVENTS } from '@/lib/dataCapabilities'
import { computeLiveProgress } from '@/lib/liveProgress'
import type { PredictionRow, PredictionParticipation } from '@/lib/predictions'
import type { InsightLine } from '@/components/predictions/MatchInsight'
import MatchScoreboard from './MatchScoreboard'
import MatchTimeline, { eventKeys } from './MatchTimeline'
import MatchLineups from './MatchLineups'
import MatchTabs from './MatchTabs'
import PredictionCard from '@/components/predictions/PredictionCard'
import LivePredictionTracker from '@/components/predictions/LivePredictionTracker'

export interface MatchPredictionItem {
  prediction: PredictionRow
  participation: PredictionParticipation
  userVoteOptionId: number | null
  insight?: { lines: InsightLine[]; sampleNote: string } | null
}

// Tight while the ball's actually rolling, so a goal shows up here well
// under a minute after it happens — relaxed while waiting for kickoff or
// during a pause, when nothing is likely to change. Matches getMatch()'s
// 20s cache window (lib/footballData.ts), so this is always fetching data
// that's actually new, never re-requesting something already cached.
const LIVE_POLL_INTERVAL_MS = 20_000
const IDLE_POLL_INTERVAL_MS = 60_000
const HIGHLIGHT_DURATION_MS = 5_000

export default function LiveMatchView({
  initialMatch,
  homePosition,
  awayPosition,
  predictions,
  isAuthenticated,
  path,
  stats,
  chat,
}: {
  initialMatch: Match
  homePosition: number | null
  awayPosition: number | null
  predictions: MatchPredictionItem[]
  isAuthenticated: boolean
  path: string
  stats: ReactNode
  chat: ReactNode
}) {
  const [match, setMatch] = useState(initialMatch)
  const [highlightedKeys, setHighlightedKeys] = useState<Set<string>>(new Set())
  const highlightTimer = useRef<ReturnType<typeof setTimeout>>()

  // Polls our own /api/matches/[id] route, never football-data.org
  // directly — see that route's own comment on why this never increases
  // real API usage. Stops entirely once the match reaches a terminal
  // status (nothing left to refresh); otherwise keeps polling through
  // SCHEDULED/TIMED too, so a page opened before kickoff still picks up
  // the match going live without the viewer needing to reload. Polls
  // faster while IN_PLAY (see LIVE_POLL_INTERVAL_MS) so goals appear here
  // on their own, without a manual refresh.
  useEffect(() => {
    if (TERMINAL_STATUSES.has(match.status)) return
    let cancelled = false

    const poll = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      try {
        const res = await fetch(`/api/matches/${match.id}`, { cache: 'no-store' })
        if (!res.ok || cancelled) return
        const body = (await res.json()) as { match?: Match }
        if (!body.match || cancelled) return
        const fresh = body.match
        const previousKeys = eventKeys(match)
        const freshKeys = eventKeys(fresh)
        const newlyAdded = new Set(Array.from(freshKeys).filter((k) => !previousKeys.has(k)))
        setMatch(fresh)
        if (newlyAdded.size > 0) {
          setHighlightedKeys(newlyAdded)
          if (highlightTimer.current) clearTimeout(highlightTimer.current)
          highlightTimer.current = setTimeout(() => setHighlightedKeys(new Set()), HIGHLIGHT_DURATION_MS)
        }
      } catch {
        // transient network hiccup — the next interval tick retries
      }
    }

    const interval = setInterval(poll, match.status === 'IN_PLAY' ? LIVE_POLL_INTERVAL_MS : IDLE_POLL_INTERVAL_MS)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [match])

  useEffect(() => () => clearTimeout(highlightTimer.current), [])

  const hasEvents =
    (match.goals?.length ?? 0) > 0 ||
    (SHOW_CARD_EVENTS && (match.bookings?.length ?? 0) > 0) ||
    (SHOW_SUBSTITUTION_EVENTS && (match.substitutions?.length ?? 0) > 0)
  // Lineups are independent of events: they're published around kickoff and
  // don't depend on a goal happening, so a genuinely 0-0 live match (easy to
  // sit in for a while, now that cards/subs no longer count toward
  // hasEvents) should still show them rather than hiding this section for
  // the whole first half.
  const hasLineups = (match.homeTeam.lineup?.length ?? 0) > 0 || (match.awayTeam.lineup?.length ?? 0) > 0
  const isLive = match.status === 'IN_PLAY' || match.status === 'PAUSED'

  // Recomputed from the live `match` state on every poll tick (see the
  // effect above), not just at initial page load — so a viewer who leaves
  // the page open through the match sees their "on track" status track the
  // score in real time, same as the scoreboard and timeline already do.
  // Only computed for predictions the viewer actually voted on: without a
  // pick there's nothing of theirs to track.
  const homeLabel = shortTeamName(match.homeTeam)
  const awayLabel = shortTeamName(match.awayTeam)
  const predictionsWithProgress = predictions.map((item) => {
    const pickedOption =
      item.userVoteOptionId != null ? item.prediction.options.find((o) => o.id === item.userVoteOptionId) : undefined
    const liveProgress =
      isLive && pickedOption ? computeLiveProgress(item.prediction.templateKey, pickedOption.label, match, homeLabel, awayLabel) : null
    return { ...item, liveProgress, pickedLabel: pickedOption?.label ?? null }
  })

  const liveTrackerItems = predictionsWithProgress
    .filter((item) => item.liveProgress && item.pickedLabel)
    .map((item) => ({ id: item.prediction.id, title: item.prediction.title, pickedLabel: item.pickedLabel as string, progress: item.liveProgress! }))

  const predictionsTab = (
    <div className="space-y-4">
      {predictionsWithProgress.length === 0 ? (
        <p className="rounded-card border border-line bg-panel px-4 py-10 text-center text-sm text-muted">
          No predictions available for this match yet.
        </p>
      ) : (
        predictionsWithProgress.map(({ prediction, participation, userVoteOptionId, insight, liveProgress }) => (
          <div key={prediction.id} className="rounded-card border border-line bg-panel p-4">
            <PredictionCard
              prediction={prediction}
              participation={participation}
              userVoteOptionId={userVoteOptionId}
              isAuthenticated={isAuthenticated}
              path={path}
              insight={insight}
              liveProgress={liveProgress}
            />
          </div>
        ))
      )}
    </div>
  )

  const overview = (
    <>
      {hasEvents && (
        <section className="rounded-card border border-line bg-panel p-3 sm:p-4">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <span aria-hidden>⚽</span> Match events
          </h2>
          <p className="mt-1 text-xs text-muted">Live goals.</p>
          <div className="mt-4">
            <MatchTimeline match={match} highlightedKeys={highlightedKeys} />
          </div>
        </section>
      )}

      {hasLineups && (
        <section className="mt-6 rounded-card border border-line bg-panel p-3 sm:p-4">
          <h2 className="text-sm font-semibold text-ink">Lineups</h2>
          <div className="mt-4">
            <MatchLineups match={match} />
          </div>
        </section>
      )}

      {!hasEvents && !hasLineups && (
        <section className="rounded-card border border-line bg-panel p-6 text-center text-sm text-muted">
          Match details will appear here once the fixture is underway. Make your predictions in the meantime.
        </section>
      )}
    </>
  )

  return (
    <>
      <MatchScoreboard match={match} homePosition={homePosition} awayPosition={awayPosition} />
      {isLive && liveTrackerItems.length > 0 && (
        <div className="mt-4">
          <LivePredictionTracker items={liveTrackerItems} />
        </div>
      )}
      <div className="mt-6">
        <MatchTabs overview={overview} predictions={predictionsTab} stats={stats} chat={chat} />
      </div>
      {isLive && <span className="sr-only" role="status" aria-live="polite">Match is live, minute {match.minute ?? ''}</span>}
    </>
  )
}
