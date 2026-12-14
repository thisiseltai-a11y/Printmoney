import { getSupabase, dbConfigured } from './supabase'

interface LichessResultRow {
  rank: number
  score: number
  username: string
}

// GET /api/tournament/{id}/results streams NDJSON (one JSON object per
// line), sorted by rank, and is Lichess's documented way to get a finished
// tournament's full, consistent final standings — the plain
// /api/tournament/{id} endpoint only returns a partial page of `standing`,
// meant for a live preview, not final results. Public, no token needed.
async function fetchLichessResults(lichessId: string, max = 200): Promise<LichessResultRow[]> {
  const res = await fetch(
    `https://lichess.org/api/tournament/${encodeURIComponent(lichessId)}/results?nb=${max}`,
    { headers: { 'User-Agent': 'Rokade (rokadechess.com)' }, cache: 'no-store' }
  )
  if (!res.ok) throw new Error(`Lichess results fetch failed: ${res.status}`)
  const text = await res.text()
  return text
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line))
}

interface RecordResult {
  recorded: number // number of arenas whose results were recorded this run
  reason?: string
}

// Finds arenas that have passed their scheduled end time but don't have
// results recorded yet, pulls their final standings from Lichess, and
// snapshots them into arena_results. Idempotent (arena_results has a unique
// constraint on arena_id+username, and finished_at gates re-processing), so
// it's safe to call on every cron run alongside createArenaIfNeeded.
export async function recordResultsIfNeeded(): Promise<RecordResult> {
  if (!dbConfigured()) return { recorded: 0, reason: 'Supabase not configured' }
  const supabase = getSupabase()

  const { data: candidates } = await supabase
    .from('arenas')
    .select('id, lichess_id, starts_at, duration_minutes')
    .is('finished_at', null)

  if (!candidates || candidates.length === 0) return { recorded: 0 }

  const now = Date.now()
  const due = candidates.filter((a) => new Date(a.starts_at).getTime() + a.duration_minutes * 60_000 < now)
  if (due.length === 0) return { recorded: 0 }

  let recorded = 0
  for (const arena of due) {
    const results = await fetchLichessResults(arena.lichess_id)

    if (results.length > 0) {
      const rows = results.map((r) => ({
        arena_id: arena.id,
        lichess_username: r.username,
        rank: r.rank,
        score: r.score,
      }))
      const { error } = await supabase.from('arena_results').upsert(rows, { onConflict: 'arena_id,lichess_username' })
      if (error) continue // leave finished_at null, retry next run
    }

    await supabase
      .from('arenas')
      .update({
        finished_at: new Date().toISOString(),
        players_count: results.length,
        winner_username: results[0]?.username ?? null,
      })
      .eq('id', arena.id)
    recorded += 1
  }

  return { recorded }
}

export interface LeaderboardRow {
  rank: number
  username: string
  points: number
}

// Standings for the most recently finished arena.
export async function getWeeklyLeaderboard(limit = 20): Promise<LeaderboardRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()

  const { data: latest } = await supabase
    .from('arenas')
    .select('id')
    .not('finished_at', 'is', null)
    .order('starts_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (!latest) return []

  const { data } = await supabase
    .from('arena_results')
    .select('lichess_username, rank, score')
    .eq('arena_id', latest.id)
    .order('rank', { ascending: true })
    .limit(limit)

  return (data ?? []).map((r) => ({ rank: r.rank, username: r.lichess_username, points: r.score }))
}

// Cumulative points across every finished arena to date. Small community
// scale (dozens of players per week) makes it simpler and plenty fast to sum
// in JS rather than lean on PostgREST's aggregate support.
export async function getSeasonLeaderboard(limit = 20): Promise<LeaderboardRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()

  const { data } = await supabase.from('arena_results').select('lichess_username, score')
  if (!data || data.length === 0) return []

  const totals = new Map<string, number>()
  for (const row of data) {
    totals.set(row.lichess_username, (totals.get(row.lichess_username) ?? 0) + row.score)
  }

  return Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([username, points], i) => ({ rank: i + 1, username, points }))
}

export interface PastArena {
  lichessId: string
  week: string
  winner: string | null
  players: number
}

export async function getPastArenas(limit = 10): Promise<PastArena[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()

  const { data } = await supabase
    .from('arenas')
    .select('lichess_id, starts_at, players_count, winner_username')
    .not('finished_at', 'is', null)
    .order('starts_at', { ascending: false })
    .limit(limit)

  return (data ?? []).map((a) => ({
    lichessId: a.lichess_id,
    week: new Date(a.starts_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
    winner: a.winner_username,
    players: a.players_count ?? 0,
  }))
}

export interface PlayerArenaStats {
  arenasPlayed: number
  bestFinish: number | null
}

export async function getPlayerArenaStats(username: string): Promise<PlayerArenaStats> {
  if (!dbConfigured()) return { arenasPlayed: 0, bestFinish: null }
  const supabase = getSupabase()

  const { data } = await supabase.from('arena_results').select('rank').ilike('lichess_username', username)
  if (!data || data.length === 0) return { arenasPlayed: 0, bestFinish: null }

  return { arenasPlayed: data.length, bestFinish: Math.min(...data.map((r) => r.rank)) }
}

export interface PlayerResultRow {
  week: string
  rank: number
  players: number
}

export async function getPlayerRecentResults(username: string, limit = 5): Promise<PlayerResultRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()

  const { data } = await supabase
    .from('arena_results')
    .select('rank, arenas!inner(starts_at, players_count)')
    .ilike('lichess_username', username)

  return (data ?? [])
    .map((r) => {
      const arena = Array.isArray(r.arenas) ? r.arenas[0] : r.arenas
      return { startsAt: arena.starts_at, rank: r.rank, players: arena.players_count ?? 0 }
    })
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime())
    .slice(0, limit)
    .map((r) => ({
      week: new Date(r.startsAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      rank: r.rank,
      players: r.players,
    }))
}
