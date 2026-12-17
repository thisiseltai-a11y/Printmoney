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

async function fdFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY as string },
    cache: 'no-store',
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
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

  for (const row of pending ?? []) {
    try {
      const match = await fdFetch<MatchDetail>(`/matches/${row.match_id}`)
      await applyMatchEvents(supabase, competitionCode, season, match)
      await supabase.from('fd_sync_queue').update({ processed: true, processed_at: new Date().toISOString() }).eq('id', row.id)
      processed++
    } catch (err) {
      errors.push(`match ${row.match_id}: ${String(err)}`)
    }
  }

  return { processed, errors }
}

export interface SyncTickResult {
  [competitionCode: string]:
    | { squad: { teams: number; players: number }; enqueue: { enqueued: number }; batch: BatchResult }
    | { error: string }
}

// Called by app/api/cron/sync-stats. Per competition: refresh bios (1
// call), enqueue newly-finished matches (1 call), then drain up to
// `matchesPerCompetition` queued match details — sized so 3 competitions
// stays under the plan's 30-calls/minute limit in one invocation.
export async function runSyncTick(matchesPerCompetition = 7): Promise<SyncTickResult> {
  const season = currentSeason()
  const summary: SyncTickResult = {}

  for (const code of SYNC_COMPETITIONS) {
    try {
      const squad = await syncSquad(code, season)
      const enqueue = await enqueueFinishedMatches(code, season)
      const batch = await processQueueBatch(code, season, matchesPerCompetition)
      summary[code] = { squad, enqueue, batch }
    } catch (err) {
      summary[code] = { error: String(err) }
    }
  }

  return summary
}
