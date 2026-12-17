import { dbConfigured, getSupabase } from './supabase'

export interface PlayerStatRow {
  player_id: number
  player_name: string
  position: string | null
  nationality: string | null
  team_id: number | null
  team_name: string | null
  team_crest: string | null
  competition_code: string
  appearances: number
  goals: number
  yellow_cards: number
  red_cards: number
}

interface PlayersOutcome {
  rows: PlayerStatRow[]
  error: string | null
}

const COLUMNS =
  'player_id, player_name, position, nationality, team_id, team_name, team_crest, competition_code, appearances, goals, yellow_cards, red_cards'

export function playerStatsConfigured(): boolean {
  return dbConfigured()
}

export async function searchPlayers(params: {
  competitionCode?: string
  season: number
  query?: string
  sortBy?: 'goals' | 'appearances' | 'yellow_cards' | 'red_cards'
  limit?: number
}): Promise<PlayersOutcome> {
  if (!playerStatsConfigured()) return { rows: [], error: null }

  try {
    const supabase = getSupabase()
    let request = supabase.from('fd_player_stats').select(COLUMNS).eq('season', params.season)

    if (params.competitionCode) request = request.eq('competition_code', params.competitionCode)
    if (params.query) request = request.ilike('player_name', `%${params.query}%`)

    const { data, error } = await request
      .order(params.sortBy ?? 'goals', { ascending: false })
      .limit(params.limit ?? 50)

    if (error) return { rows: [], error: error.message }
    return { rows: (data as PlayerStatRow[]) ?? [], error: null }
  } catch (err) {
    return { rows: [], error: err instanceof Error ? err.message : 'Failed to load players.' }
  }
}

export interface TeamPlayerStat {
  appearances: number
  goals: number
  yellow_cards: number
  red_cards: number
}

interface TeamStatsOutcome {
  // Keyed by player_id. A player can have rows in more than one of our
  // competitions (e.g. a club playing both its league and the Champions
  // League) — those rows are summed into one total per player here.
  byPlayerId: Map<number, TeamPlayerStat>
  error: string | null
}

export async function getTeamPlayerStats(teamId: number, season: number): Promise<TeamStatsOutcome> {
  if (!playerStatsConfigured()) return { byPlayerId: new Map(), error: null }

  try {
    const supabase = getSupabase()
    const { data, error } = await supabase
      .from('fd_player_stats')
      .select('player_id, appearances, goals, yellow_cards, red_cards')
      .eq('season', season)
      .eq('team_id', teamId)

    if (error) return { byPlayerId: new Map(), error: error.message }

    const byPlayerId = new Map<number, TeamPlayerStat>()
    for (const row of data ?? []) {
      const existing = byPlayerId.get(row.player_id) ?? { appearances: 0, goals: 0, yellow_cards: 0, red_cards: 0 }
      byPlayerId.set(row.player_id, {
        appearances: existing.appearances + row.appearances,
        goals: existing.goals + row.goals,
        yellow_cards: existing.yellow_cards + row.yellow_cards,
        red_cards: existing.red_cards + row.red_cards,
      })
    }
    return { byPlayerId, error: null }
  } catch (err) {
    return { byPlayerId: new Map(), error: err instanceof Error ? err.message : 'Failed to load team stats.' }
  }
}

export interface TeamSearchResult {
  team_id: number
  team_name: string
  team_crest: string | null
}

// Teams aren't their own synced table — they're synthesized from the
// distinct team_id/team_name/team_crest already present on fd_player_stats
// rows, so search gets real team results without a new data source.
export async function searchTeams(query: string, season: number, limit = 5): Promise<{ rows: TeamSearchResult[]; error: string | null }> {
  if (!playerStatsConfigured() || !query.trim()) return { rows: [], error: null }

  try {
    const supabase = getSupabase()
    const { data, error } = await supabase
      .from('fd_player_stats')
      .select('team_id, team_name, team_crest')
      .eq('season', season)
      .not('team_id', 'is', null)
      .ilike('team_name', `%${query}%`)
      .limit(50)

    if (error) return { rows: [], error: error.message }

    const byTeamId = new Map<number, TeamSearchResult>()
    for (const row of (data as TeamSearchResult[]) ?? []) {
      if (!byTeamId.has(row.team_id)) byTeamId.set(row.team_id, row)
    }
    return { rows: Array.from(byTeamId.values()).slice(0, limit), error: null }
  } catch (err) {
    return { rows: [], error: err instanceof Error ? err.message : 'Failed to search teams.' }
  }
}

export async function getPlayersByIds(playerIds: number[], season: number): Promise<PlayersOutcome> {
  if (!playerStatsConfigured() || playerIds.length === 0) return { rows: [], error: null }

  try {
    const supabase = getSupabase()
    const { data, error } = await supabase
      .from('fd_player_stats')
      .select(COLUMNS)
      .eq('season', season)
      .in('player_id', playerIds)

    if (error) return { rows: [], error: error.message }
    return { rows: (data as PlayerStatRow[]) ?? [], error: null }
  } catch (err) {
    return { rows: [], error: err instanceof Error ? err.message : 'Failed to load players.' }
  }
}
