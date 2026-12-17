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
