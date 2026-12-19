// Builds fd_player_stats by aggregating football-data.org match events
// ourselves — see the long comment above that table in supabase/schema.sql
// for why (the API has no per-player season-stats endpoint on this plan).
//
// Honesty check on appearances: this reads each match's homeTeam.lineup /
// awayTeam.lineup arrays plus substitutions, which is the shape the "Free +
// Deep Data" plan's docs describe for lineup data, but it hasn't been
// verified against a real response yet (this sandbox can't reach
// football-data.org — see the session's network notes). If those fields
// come back under different names or missing, appearances will under-count
// (silently, not crash) while goals/cards still work since those shapes are
// well-documented and used elsewhere in this file already. Check real data
// after the first sync runs.
import { getSupabase } from './supabase'

const BASE_URL = 'https://api.football-data.org/v4'

export const SYNC_COMPETITIONS = ['PL', 'PD', 'CL'] as const
export type SyncCompetition = (typeof SYNC_COMPETITIONS)[number]

// Matches involving any of these clubs get synced before anything else, so
// the stats people actually look for show up well before a full season
// backfill finishes (see runSyncTick's comment on the daily batch limit).
// Matched as a case-insensitive substring of football-data.org's team name,
// so "Manchester United FC" still matches "Manchester United".
export const FEATURED_TEAM_NAME_FRAGMENTS = [
  'Manchester United',
  'Manchester City',
  'Liverpool',
  'Arsenal',
  'Chelsea',
  'Tottenham',
  'Real Madrid',
  'Barcelona',
  'Atlético Madrid',
  'Atletico Madrid',
  'Bayern München',
  'Bayern Munich',
  'Paris Saint-Germain',
  'Juventus',
  'Inter',
  'AC Milan',
  'Borussia Dortmund',
]

export function isFeaturedMatch(homeTeamName?: string, awayTeamName?: string): boolean {
  return FEATURED_TEAM_NAME_FRAGMENTS.some(
    (fragment) => homeTeamName?.includes(fragment) || awayTeamName?.includes(fragment)
  )
}

// European season convention: the 2026/27 season is "season 2026" and runs
// July 2026 through ~May 2027.
export function currentSeason(): number {
  const now = new Date()
  const year = now.getUTCFullYear()
  return now.getUTCMonth() >= 6 /* July */ ? year : year - 1
}

type Supabase = ReturnType<typeof getSupabase>

// Distinguished from a generic fetch failure so callers can stop issuing
// further calls for the rest of this tick instead of retrying into a wall.
class RateLimitError extends Error {}

// Every football-data.org call in a tick — bios, enqueue, and every queued
// match detail, across all three competitions — shares this one pacer, so
// nothing can burst past the plan's per-minute quota no matter which order
// callers happen to run in. ~2.2s/call keeps us under the documented
// 30-calls/minute limit with margin; previously there was no pacing at all,
// which meant a tick's ~27 back-to-back calls could trip the real limiter
// within the first second or two, 429-ing most of that day's work silently
// (processQueueBatch swallows per-match errors into its `errors` list, and
// the whole run looked "successful" in the cron summary either way) — the
// likely cause of goal totals lagging far behind how many matches have
// actually been played.
const MIN_CALL_INTERVAL_MS = 2200
let lastCallAt = 0
async function pace(): Promise<void> {
  const wait = lastCallAt + MIN_CALL_INTERVAL_MS - Date.now()
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
  lastCallAt = Date.now()
}

async function fdFetch<T>(path: string): Promise<T> {
  await pace()
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY as string },
    cache: 'no-store',
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    if (res.status === 429) throw new RateLimitError(`football-data.org 429 on ${path}`)
    throw new Error(`football-data.org ${res.status} on ${path}${body ? ` — ${body.slice(0, 300)}` : ''}`)
  }
  return res.json() as Promise<T>
}

interface SquadMember {
  id: number
  name: string
  position: string | null
  nationality: string | null
}

interface CompetitionTeamsResponse {
  teams: {
    id: number
    name: string
    crest: string | null
    squad: SquadMember[]
  }[]
}

export async function syncSquad(competitionCode: string, season: number): Promise<{ teams: number; players: number }> {
  const supabase = getSupabase()
  const data = await fdFetch<CompetitionTeamsResponse>(`/competitions/${competitionCode}/teams?season=${season}`)
  const teams = data.teams ?? []

  const rows = teams.flatMap((team) =>
    (team.squad ?? []).map((p) => ({
      competition_code: competitionCode,
      season,
      player_id: p.id,
      player_name: p.name,
      position: p.position ?? null,
      nationality: p.nationality ?? null,
      team_id: team.id,
      team_name: team.name,
      team_crest: team.crest ?? null,
      updated_at: new Date().toISOString(),
    }))
  )

  if (rows.length > 0) {
    // Only the bio columns above are in this payload, so Postgres's
    // ON CONFLICT ... DO UPDATE only touches those — an existing row's
    // appearances/goals/cards are left exactly as they were. A brand-new
    // row gets those from the table's own column defaults (0).
    const { error } = await supabase.from('fd_player_stats').upsert(rows, { onConflict: 'competition_code,season,player_id' })
    if (error) throw error
  }

  return { teams: teams.length, players: rows.length }
}

interface MatchListResponse {
  matches: { id: number; homeTeam?: { name?: string }; awayTeam?: { name?: string } }[]
}

export async function enqueueFinishedMatches(competitionCode: string, season: number): Promise<{ enqueued: number }> {
  const supabase = getSupabase()
  const data = await fdFetch<MatchListResponse>(`/competitions/${competitionCode}/matches?season=${season}&status=FINISHED`)
  const rows = (data.matches ?? []).map((m) => ({
    competition_code: competitionCode,
    season,
    match_id: m.id,
    featured: isFeaturedMatch(m.homeTeam?.name, m.awayTeam?.name),
  }))
  if (rows.length === 0) return { enqueued: 0 }

  // This payload never includes `processed`/`processed_at`, so re-running
  // this on an already-queued match only refreshes `featured` — it can
  // never reset a processed match back to pending.
  const { error } = await supabase.from('fd_sync_queue').upsert(rows, { onConflict: 'match_id' })
  if (error) throw error
  return { enqueued: rows.length }
}

interface MatchPlayerRef {
  id?: number
  name?: string
}

interface MatchDetail {
  homeTeam?: { lineup?: MatchPlayerRef[]; bench?: MatchPlayerRef[] }
  awayTeam?: { lineup?: MatchPlayerRef[]; bench?: MatchPlayerRef[] }
  goals?: { type?: string; scorer?: MatchPlayerRef }[]
  bookings?: { card?: string; player?: MatchPlayerRef }[]
  substitutions?: { playerIn?: MatchPlayerRef }[]
}

type StatField = 'appearances' | 'goals' | 'yellow_cards' | 'red_cards'
type StatDelta = { name: string } & Partial<Record<StatField, number>>

async function bumpPlayerStat(supabase: Supabase, competitionCode: string, season: number, playerId: number, delta: StatDelta) {
  const { data: existing } = await supabase
    .from('fd_player_stats')
    .select('id, appearances, goals, yellow_cards, red_cards')
    .eq('competition_code', competitionCode)
    .eq('season', season)
    .eq('player_id', playerId)
    .maybeSingle()

  if (existing) {
    const update: Partial<Record<StatField, number>> = {}
    ;(['appearances', 'goals', 'yellow_cards', 'red_cards'] as const).forEach((field) => {
      const amount = delta[field]
      if (amount) update[field] = (existing[field] ?? 0) + amount
    })
    if (Object.keys(update).length > 0) {
      await supabase.from('fd_player_stats').update(update).eq('id', existing.id)
    }
  } else {
    await supabase.from('fd_player_stats').insert({
      competition_code: competitionCode,
      season,
      player_id: playerId,
      player_name: delta.name,
      appearances: delta.appearances ?? 0,
      goals: delta.goals ?? 0,
      yellow_cards: delta.yellow_cards ?? 0,
      red_cards: delta.red_cards ?? 0,
    })
  }
}

async function applyMatchEvents(supabase: Supabase, competitionCode: string, season: number, match: MatchDetail) {
  const deltas = new Map<number, StatDelta>()
  const bump = (ref: MatchPlayerRef | undefined, field: StatField) => {
    if (!ref?.id || !ref.name) return
    const existing = deltas.get(ref.id) ?? { name: ref.name }
    existing[field] = (existing[field] ?? 0) + 1
    deltas.set(ref.id, existing)
  }

  for (const side of [match.homeTeam, match.awayTeam]) {
    for (const p of side?.lineup ?? []) bump(p, 'appearances')
  }
  for (const sub of match.substitutions ?? []) bump(sub.playerIn, 'appearances')
  for (const g of match.goals ?? []) {
    if (g.type !== 'OWN') bump(g.scorer, 'goals')
  }
  for (const b of match.bookings ?? []) {
    if (b.card === 'YELLOW_CARD') bump(b.player, 'yellow_cards')
    if (b.card === 'RED_CARD' || b.card === 'YELLOW_RED_CARD') bump(b.player, 'red_cards')
  }

  await Promise.all(
    Array.from(deltas.entries()).map(([playerId, delta]) => bumpPlayerStat(supabase, competitionCode, season, playerId, delta))
  )
}

export interface BatchResult {
  processed: number
  errors: string[]
  // Set once a call 429s — the caller should stop issuing more calls this
  // tick rather than keep retrying into a limiter that's already tripped.
  rateLimited?: boolean
}

export async function processQueueBatch(competitionCode: string, season: number, limit: number): Promise<BatchResult> {
  const supabase = getSupabase()
  const { data: pending } = await supabase
    .from('fd_sync_queue')
    .select('id, match_id')
    .eq('competition_code', competitionCode)
    .eq('processed', false)
    .order('featured', { ascending: false })
    .order('id', { ascending: true })
    .limit(limit)

  const errors: string[] = []
  let processed = 0
  let rateLimited = false

  for (const row of pending ?? []) {
    if (rateLimited) break
    try {
      const match = await fdFetch<MatchDetail>(`/matches/${row.match_id}`)
      await applyMatchEvents(supabase, competitionCode, season, match)
      await supabase.from('fd_sync_queue').update({ processed: true, processed_at: new Date().toISOString() }).eq('id', row.id)
      processed++
    } catch (err) {
      errors.push(`match ${row.match_id}: ${String(err)}`)
      if (err instanceof RateLimitError) rateLimited = true
    }
  }

  return { processed, errors, rateLimited }
}

export interface SyncTickResult {
  [competitionCode: string]:
    | { squad: { teams: number; players: number }; enqueue: { enqueued: number }; batch: BatchResult }
    | { error: string }
}

// Called by app/api/cron/sync-stats, twice/day (06:00 and 18:00 UTC — see
// vercel.json; Hobby allows multiple cron entries as long as each fires at
// most once a day, so this isn't one schedule running twice, it's two
// separate once-a-day schedules 12 hours apart). Vercel cuts the function
// off at maxDuration (60s) — stop issuing new football-data.org calls with
// margin to let in-flight work finish and the response return.
const TICK_DEADLINE_MS = 52_000

// Refreshes bios + enqueues newly-finished matches for every competition,
// then drains the match-detail queue one match at a time, round-robin
// across competitions, until the shared per-invocation call budget (paced
// in fdFetch, see its comment) runs out or every queue is empty. Draining
// round-robin — rather than fully processing one competition before the
// next, as this used to — means whichever competition runs first can't eat
// the whole budget while the others get zero progress for the day; a full
// mid-season backlog still takes many invocations to clear (same as
// before), but every day now makes guaranteed, evenly-spread progress
// instead of a burst of calls that could silently 429 partway through.
//
// `skipSquad` lets the second of the day's two cron invocations (see
// vercel.json — Hobby allows multiple cron entries, each capped at once a
// day, so running the same idempotent route twice a day roughly doubles
// match-detail throughput) skip the 3 squad-bio calls, which only refresh
// player names/positions/crests and barely change day to day — not the
// goals/cards/appearances tallies, which come from applyMatchEvents
// regardless. That frees ~6.6s of the budget for more match-detail calls on
// that run. enqueueFinishedMatches still runs every time, since that's how
// newly-finished matches actually enter the backlog to begin with.
export async function runSyncTick(options?: { skipSquad?: boolean }): Promise<SyncTickResult> {
  const season = currentSeason()
  const startedAt = Date.now()
  let rateLimited = false

  const bio: Record<
    SyncCompetition,
    { squad: { teams: number; players: number } | null; enqueue: { enqueued: number } | null; error: string | null }
  > = {
    PL: { squad: null, enqueue: null, error: null },
    PD: { squad: null, enqueue: null, error: null },
    CL: { squad: null, enqueue: null, error: null },
  }

  for (const code of SYNC_COMPETITIONS) {
    if (rateLimited) {
      bio[code].error = 'skipped — rate limit hit earlier this tick'
      continue
    }
    try {
      if (!options?.skipSquad) bio[code].squad = await syncSquad(code, season)
      bio[code].enqueue = await enqueueFinishedMatches(code, season)
    } catch (err) {
      if (err instanceof RateLimitError) rateLimited = true
      bio[code].error = String(err)
    }
  }

  const batch: Record<SyncCompetition, BatchResult> = {
    PL: { processed: 0, errors: [] },
    PD: { processed: 0, errors: [] },
    CL: { processed: 0, errors: [] },
  }
  const exhausted = new Set<SyncCompetition>()
  while (!rateLimited && exhausted.size < SYNC_COMPETITIONS.length && Date.now() - startedAt < TICK_DEADLINE_MS) {
    for (const code of SYNC_COMPETITIONS) {
      if (exhausted.has(code) || rateLimited) continue
      if (Date.now() - startedAt >= TICK_DEADLINE_MS) break
      const result = await processQueueBatch(code, season, 1)
      batch[code].processed += result.processed
      batch[code].errors.push(...result.errors)
      if (result.rateLimited) rateLimited = true
      else if (result.processed === 0 && result.errors.length === 0) exhausted.add(code)
    }
  }

  const summary: SyncTickResult = {}
  for (const code of SYNC_COMPETITIONS) {
    summary[code] =
      bio[code].squad === null && bio[code].enqueue === null && bio[code].error
        ? { error: bio[code].error! }
        : { squad: bio[code].squad ?? { teams: 0, players: 0 }, enqueue: bio[code].enqueue ?? { enqueued: 0 }, batch: batch[code] }
  }
  return summary
}
