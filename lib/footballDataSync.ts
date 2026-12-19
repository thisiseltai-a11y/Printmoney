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
import { randomUUID } from 'node:crypto'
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

export interface MatchPlayerRef {
  id?: number
  name?: string
}

export interface MatchDetail {
  homeTeam?: { lineup?: MatchPlayerRef[]; bench?: MatchPlayerRef[] }
  awayTeam?: { lineup?: MatchPlayerRef[]; bench?: MatchPlayerRef[] }
  goals?: { type?: string; scorer?: MatchPlayerRef }[]
  bookings?: { card?: string; player?: MatchPlayerRef }[]
  substitutions?: { playerIn?: MatchPlayerRef }[]
}

export type StatType = 'appearance' | 'goal' | 'yellow_card' | 'red_card'
export interface MatchStatEvent {
  playerId: number
  playerName: string
  statType: StatType
  amount: number
}

// Pure, DB-free computation of what one match's detail payload credits to
// each player — exported so this can be unit-tested without a database or
// network. This used to also write straight to fd_player_stats (blindly
// adding to whatever was already there); now it only computes the numbers,
// and apply_match_stats() in supabase/schema.sql is what actually persists
// them, idempotently, via the fd_match_stat_events ledger (see that
// function's comment for why the split matters: it's what makes
// reprocessing the same match — on purpose or by accident — safe).
export function computeMatchStatEvents(match: MatchDetail): MatchStatEvent[] {
  const amounts = new Map<string, MatchStatEvent>()
  const bump = (ref: MatchPlayerRef | undefined, statType: StatType) => {
    if (!ref?.id || !ref.name) return
    const key = `${ref.id}:${statType}`
    const existing = amounts.get(key)
    if (existing) existing.amount += 1
    else amounts.set(key, { playerId: ref.id, playerName: ref.name, statType, amount: 1 })
  }

  for (const side of [match.homeTeam, match.awayTeam]) {
    for (const p of side?.lineup ?? []) bump(p, 'appearance')
  }
  for (const sub of match.substitutions ?? []) bump(sub.playerIn, 'appearance')
  for (const g of match.goals ?? []) {
    if (g.type !== 'OWN') bump(g.scorer, 'goal')
  }
  for (const b of match.bookings ?? []) {
    if (b.card === 'YELLOW_CARD') bump(b.player, 'yellow_card')
    if (b.card === 'RED_CARD' || b.card === 'YELLOW_RED_CARD') bump(b.player, 'red_card')
  }

  return Array.from(amounts.values())
}

export interface BatchResult {
  processed: number
  errors: string[]
  // Set once a call 429s — the caller should stop issuing more calls this
  // tick rather than keep retrying into a limiter that's already tripped.
  rateLimited?: boolean
}

// How long a claim on a queue row is honored before another invocation is
// allowed to reclaim it as abandoned (see claim_sync_queue_batch's comment
// in supabase/schema.sql). Comfortably longer than one fdFetch call could
// ever take, short enough that a genuinely dead invocation's rows aren't
// stuck for long.
const CLAIM_STALE_MINUTES = 5

export async function processQueueBatch(competitionCode: string, season: number, limit: number, claimId: string): Promise<BatchResult> {
  const supabase = getSupabase()
  const { data: claimed, error: claimError } = await supabase.rpc('claim_sync_queue_batch', {
    p_competition_code: competitionCode,
    p_limit: limit,
    p_claim_id: claimId,
    p_stale_minutes: CLAIM_STALE_MINUTES,
  })
  if (claimError) return { processed: 0, errors: [`claim failed for ${competitionCode}: ${claimError.message}`] }

  const errors: string[] = []
  let processed = 0
  let rateLimited = false

  for (const row of (claimed as { id: number; match_id: number }[] | null) ?? []) {
    if (rateLimited) {
      // Not claimed-and-skipped — release immediately rather than making
      // the next invocation wait out the full stale window for a row we
      // simply never got to this tick.
      await supabase.from('fd_sync_queue').update({ claimed_at: null, claimed_by: null }).eq('id', row.id)
      continue
    }
    try {
      const match = await fdFetch<MatchDetail>(`/matches/${row.match_id}`)
      const events = computeMatchStatEvents(match)
      const { error: applyError } = await supabase.rpc('apply_match_stats', {
        p_match_id: row.match_id,
        p_queue_id: row.id,
        p_competition_code: competitionCode,
        p_season: season,
        p_events: events.map((e) => ({ player_id: e.playerId, player_name: e.playerName, stat_type: e.statType, amount: e.amount })),
      })
      if (applyError) throw applyError
      processed++
    } catch (err) {
      errors.push(`match ${row.match_id}: ${String(err)}`)
      if (err instanceof RateLimitError) rateLimited = true
      // Release the claim either way so a transient failure (not a 429) is
      // immediately retryable next tick instead of waiting out the stale
      // window — the row is still unprocessed, apply_match_stats never ran
      // (or rolled back whole), so there's nothing to undo.
      await supabase.from('fd_sync_queue').update({ claimed_at: null, claimed_by: null }).eq('id', row.id)
    }
  }

  return { processed, errors, rateLimited }
}

export interface CompetitionSyncStatus {
  total: number
  processed: number
  pending: number
  unverified: number
}

// Shared by lib/adminDashboard.ts's dashboard display and
// lib/predictionGeneration.ts's player-milestone gating — "can we currently
// vouch for this competition's fd_player_stats totals" boils down to the
// same numbers either way: matches still waiting to be processed
// (`pending`), and matches marked processed but never confirmed through the
// idempotent ledger (`unverified` — see count_unverified_processed in
// supabase/schema.sql, which flags rows the old pre-ledger code processed).
// Both must be zero before trusting a player's season total as complete.
export async function getCompetitionSyncStatus(competitionCode: string): Promise<CompetitionSyncStatus> {
  const supabase = getSupabase()
  const [{ count: total }, { count: processed }, { data: unverifiedCount }] = await Promise.all([
    supabase.from('fd_sync_queue').select('id', { count: 'exact', head: true }).eq('competition_code', competitionCode),
    supabase
      .from('fd_sync_queue')
      .select('id', { count: 'exact', head: true })
      .eq('competition_code', competitionCode)
      .eq('processed', true),
    supabase.rpc('count_unverified_processed', { p_competition_code: competitionCode }),
  ])
  const t = total ?? 0
  const p = processed ?? 0
  const unverified = typeof unverifiedCount === 'number' ? unverifiedCount : 0
  return { total: t, processed: p, pending: t - p, unverified }
}

export interface CompetitionTickResult {
  squad: { teams: number; players: number } | 'skipped' | null
  enqueue: { enqueued: number } | null
  batch: BatchResult
  error?: string
}

export type SyncTickResult =
  | { skipped: true; reason: 'already_running' }
  | { skipped: false; runId: number; competitions: Record<SyncCompetition, CompetitionTickResult> }

// Called by app/api/cron/sync-stats three times/week-equivalent (06:00 and
// 18:00 UTC daily, plus a Monday 03:00 UTC full-squad run — see
// vercel.json; Hobby allows multiple cron entries as long as each
// individual entry fires at most once a day, so this is three separate
// once-a-day-or-less schedules, not one schedule running too often).
// Vercel cuts the function off at maxDuration — stop issuing new
// football-data.org calls with a safe shutdown buffer to let the
// in-flight call finish, release the run lock, and let the response
// return before the hard timeout hits.
//
// Raised from 52s/60s to 260s/280s on the assumption Fluid Compute is
// active on this Vercel project (default for new projects; verify in
// Project Settings → Functions if this tick starts timing out instead of
// completing — see the session notes for how to check). Fluid Compute's
// Active CPU billing doesn't charge for time spent waiting on pace()'s
// setTimeout or on network I/O — which is ~99% of this function's
// wall-clock time — so this long a duration costs a few seconds of real
// CPU time per invocation, not 260s of it.
const MAX_DURATION_MS = 280_000
const SHUTDOWN_BUFFER_MS = 20_000
const TICK_DEADLINE_MS = MAX_DURATION_MS - SHUTDOWN_BUFFER_MS

// A sync invocation stuck in 'running' past this long is assumed crashed
// (killed process, uncaught exception that skipped the finally block,
// infra restart mid-tick) rather than genuinely still working — comfortably
// longer than MAX_DURATION_MS so a live run is never mistaken for dead.
const STALE_RUN_MINUTES = 10

// Reaps any run stuck in 'running' past STALE_RUN_MINUTES, then tries to
// start a new one. sync_runs' partial unique index (one row at a time with
// status = 'running') is the actual mutual-exclusion lock — a concurrent
// caller's insert hits a unique-violation (Postgres code 23505) and this
// returns null instead of throwing, so the cron and a manual "Run sync
// now" click (or two overlapping cron entries) can never run at the same
// time; whichever loses just skips this invocation cleanly.
async function acquireRunLock(supabase: Supabase, trigger: 'cron' | 'manual', fullSquad: boolean): Promise<number | null> {
  await supabase
    .from('sync_runs')
    .update({ status: 'failed', finished_at: new Date().toISOString(), errors: ['abandoned — exceeded max run time'] })
    .eq('status', 'running')
    .lt('started_at', new Date(Date.now() - STALE_RUN_MINUTES * 60_000).toISOString())

  const { data, error } = await supabase.from('sync_runs').insert({ trigger, full_squad: fullSquad }).select('id').single()
  if (error) {
    if (error.code === '23505') return null
    throw error
  }
  return data.id
}

async function finishRunLock(
  supabase: Supabase,
  runId: number,
  patch: { status: 'completed' | 'failed'; matchesProcessed: number; errors: string[]; summary?: unknown }
) {
  await supabase
    .from('sync_runs')
    .update({
      status: patch.status,
      finished_at: new Date().toISOString(),
      matches_processed: patch.matchesProcessed,
      errors: patch.errors,
      summary: patch.summary ?? null,
    })
    .eq('id', runId)
}

// Refreshes bios + enqueues newly-finished matches for every competition,
// then drains the match-detail queue one match at a time, round-robin
// across competitions, until the shared per-invocation call budget (paced
// in fdFetch, see its comment) runs out or every queue is empty — the
// `exhausted` check below means a tick that clears the whole backlog stops
// immediately rather than idling until TICK_DEADLINE_MS. Draining
// round-robin — rather than fully processing one competition before the
// next — means whichever competition runs first can't eat the whole
// budget while the others get zero progress for the day.
//
// `fullSquad` opts a run into the 3 squad-bio calls, which only refresh
// player names/positions/crests and barely change day to day outside
// transfer windows — not the goals/cards/appearances tallies, which come
// from computeMatchStatEvents/apply_match_stats regardless of squad sync
// cadence (a transferred-in player who's never had a squad sync still gets
// a correct fd_player_stats row the moment they're credited in a match —
// apply_match_stats creates it if missing). Off by default so the two daily
// ticks spend their whole budget on the match-detail backlog; the weekly
// cron entry passes it explicitly.
export async function runSyncTick(options?: { trigger?: 'cron' | 'manual'; fullSquad?: boolean }): Promise<SyncTickResult> {
  const supabase = getSupabase()
  const trigger = options?.trigger ?? 'cron'
  const fullSquad = options?.fullSquad ?? false

  const runId = await acquireRunLock(supabase, trigger, fullSquad)
  if (runId === null) return { skipped: true, reason: 'already_running' }

  try {
    const season = currentSeason()
    const startedAt = Date.now()
    let rateLimited = false
    const claimId = `${trigger}-${runId}-${randomUUID()}`

    const bio: Record<SyncCompetition, CompetitionTickResult> = {
      PL: { squad: null, enqueue: null, batch: { processed: 0, errors: [] } },
      PD: { squad: null, enqueue: null, batch: { processed: 0, errors: [] } },
      CL: { squad: null, enqueue: null, batch: { processed: 0, errors: [] } },
    }

    for (const code of SYNC_COMPETITIONS) {
      if (rateLimited) {
        bio[code].error = 'skipped — rate limit hit earlier this tick'
        continue
      }
      try {
        bio[code].squad = fullSquad ? await syncSquad(code, season) : 'skipped'
        bio[code].enqueue = await enqueueFinishedMatches(code, season)
      } catch (err) {
        if (err instanceof RateLimitError) rateLimited = true
        bio[code].error = String(err)
      }
    }

    const exhausted = new Set<SyncCompetition>()
    while (!rateLimited && exhausted.size < SYNC_COMPETITIONS.length && Date.now() - startedAt < TICK_DEADLINE_MS) {
      for (const code of SYNC_COMPETITIONS) {
        if (exhausted.has(code) || rateLimited) continue
        if (Date.now() - startedAt >= TICK_DEADLINE_MS) break
        const result = await processQueueBatch(code, season, 1, claimId)
        bio[code].batch.processed += result.processed
        bio[code].batch.errors.push(...result.errors)
        if (result.rateLimited) rateLimited = true
        else if (result.processed === 0 && result.errors.length === 0) exhausted.add(code)
      }
    }

    const matchesProcessed = SYNC_COMPETITIONS.reduce((sum, code) => sum + bio[code].batch.processed, 0)
    const allErrors = SYNC_COMPETITIONS.flatMap((code) => bio[code].batch.errors.map((e) => `${code}: ${e}`))
    await finishRunLock(supabase, runId, { status: 'completed', matchesProcessed, errors: allErrors, summary: bio })

    return { skipped: false, runId, competitions: bio }
  } catch (err) {
    await finishRunLock(supabase, runId, { status: 'failed', matchesProcessed: 0, errors: [String(err)] })
    throw err
  }
}
