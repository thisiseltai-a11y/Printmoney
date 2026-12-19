'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TERMINAL_STATUSES, type Match } from '@/lib/footballData'
import { SHOW_CARD_EVENTS, SHOW_SUBSTITUTION_EVENTS } from '@/lib/dataCapabilities'
import MatchScoreboard from './MatchScoreboard'
import MatchTimeline, { eventKeys } from './MatchTimeline'
import MatchLineups from './MatchLineups'
import MatchTabs from './MatchTabs'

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
  stats,
  chat,
}: {
  initialMatch: Match
  homePosition: number | null
  awayPosition: number | null
  predictions: ReactNode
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
  const isLive = match.status === 'IN_PLAY' || match.status === 'PAUSED'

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

      {hasEvents && (
        <section className="mt-6 rounded-card border border-line bg-panel p-3 sm:p-4">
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

  return (
    <>
      <MatchScoreboard match={match} homePosition={homePosition} awayPosition={awayPosition} />
      <div className="mt-6">
        <MatchTabs overview={overview} predictions={predictions} stats={stats} chat={chat} />
      </div>
      {isLive && <span className="sr-only" role="status" aria-live="polite">Match is live, minute {match.minute ?? ''}</span>}
    </>
  )
}
