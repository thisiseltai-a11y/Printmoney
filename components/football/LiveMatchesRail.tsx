'use client'

import { useEffect, useState } from 'react'
import type { Match } from '@/lib/footballData'
import MatchRow from './MatchRow'

const POLL_INTERVAL_MS = 20_000

// Keeps a list of live matches fresh while the page sits open, polling the
// same 20s-cached /api/live-matches route a single match's own detail page
// polls (lib/footballData.ts's getMatches(code,'LIVE')) — so this rail and
// a match's own page never drift into showing two different scores for the
// same live game, which was happening when this rail was plain SSR output
// that only ever reflected whatever the score was at the last page load.
export default function LiveMatchesRail({
  initialRows,
  limit,
  compact = false,
}: {
  initialRows: Match[]
  limit?: number
  compact?: boolean
}) {
  const [rows, setRows] = useState(initialRows)

  useEffect(() => {
    let cancelled = false
    const poll = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      try {
        const res = await fetch('/api/live-matches', { cache: 'no-store' })
        if (!res.ok || cancelled) return
        const body = (await res.json()) as { rows?: Match[] }
        if (!cancelled && body.rows) setRows(body.rows)
      } catch {
        // transient network hiccup — the next interval tick retries
      }
    }
    const interval = setInterval(poll, POLL_INTERVAL_MS)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  const shown = typeof limit === 'number' ? rows.slice(0, limit) : rows

  return (
    <>
      {shown.map((m) => (
        <MatchRow key={m.id} match={m} compact={compact} />
      ))}
    </>
  )
}
