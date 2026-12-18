// Deterministic ranking signals for Discover's prediction feed. The goal is
// a healthier feed than raw insertion order — surfacing what's actually
// relevant right now (genuine participation, an approaching deadline,
// freshness) — without ever fabricating a "popularity" that isn't backed by
// real votes. No AI, no randomness: every input here is a real timestamp or
// a real vote count already in the database.

export const MIN_VOTES_FOR_TRENDING = 3

// Log-scaled and capped so one runaway prediction can't dominate the feed
// forever — the difference between 5 and 15 votes matters a lot more than
// the difference between 500 and 510.
export function participationScore(totalVotes: number): number {
  return Math.min(1, Math.log10(totalVotes + 1) / 2) // ~1.0 around 100 votes
}

// Peaks in the final 48h before a deadline (most actionable right now),
// fades out for anything more than a week away, 0 once it's already closed
// (a closed prediction isn't "urgent," it's done).
export function urgencyScore(closesAt: string, now = new Date()): number {
  const hoursLeft = (new Date(closesAt).getTime() - now.getTime()) / 36e5
  if (hoursLeft <= 0) return 0
  if (hoursLeft <= 48) return 1
  const weekHours = 24 * 7
  if (hoursLeft >= weekHours) return 0.1
  return 1 - (hoursLeft - 48) / (weekHours - 48)
}

// Keeps the feed from going stale when nothing's being voted on yet — a
// brand-new question gets a small, fading boost over its first week.
export function recencyScore(createdAt: string, now = new Date()): number {
  const hoursOld = (now.getTime() - new Date(createdAt).getTime()) / 36e5
  return Math.max(0, 1 - hoursOld / (24 * 7))
}

export interface RankInputs {
  totalVotes: number
  closesAt: string
  createdAt: string
  featured?: boolean
}

// Participation weighted highest (genuine engagement is the strongest real
// signal), deadline urgency next (actionable right now), recency last (a
// tie-breaker so new questions aren't buried under old ones with a head
// start on votes). Featured is handled by callers as its own bucket, not
// folded into this score — editorial and "trending" are always shown and
// labeled separately, per product requirement, never blended together.
export function discoveryScore(input: RankInputs, now = new Date()): number {
  return (
    participationScore(input.totalVotes) * 3 +
    urgencyScore(input.closesAt, now) * 1.5 +
    recencyScore(input.createdAt, now) * 0.5
  )
}
