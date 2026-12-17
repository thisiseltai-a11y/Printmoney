import { dbConfigured, getSupabase } from './supabase'

export interface WatchedTeam {
  teamId: number
  teamName: string
  teamCrest: string | null
  createdAt: string
}

export async function getWatchlist(userId: string): Promise<WatchedTeam[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('watchlist_teams')
    .select('team_id, team_name, team_crest, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  return (data ?? []).map((row) => ({
    teamId: row.team_id,
    teamName: row.team_name,
    teamCrest: row.team_crest,
    createdAt: row.created_at,
  }))
}

export async function isTeamWatched(userId: string, teamId: number): Promise<boolean> {
  if (!dbConfigured()) return false
  const supabase = getSupabase()
  const { data } = await supabase
    .from('watchlist_teams')
    .select('id')
    .eq('user_id', userId)
    .eq('team_id', teamId)
    .maybeSingle()
  return !!data
}

export async function addToWatchlist(
  userId: string,
  teamId: number,
  teamName: string,
  teamCrest: string | null
): Promise<void> {
  const supabase = getSupabase()
  await supabase
    .from('watchlist_teams')
    .upsert({ user_id: userId, team_id: teamId, team_name: teamName, team_crest: teamCrest }, { onConflict: 'user_id,team_id' })
}

export async function removeFromWatchlist(userId: string, teamId: number): Promise<void> {
  const supabase = getSupabase()
  await supabase.from('watchlist_teams').delete().eq('user_id', userId).eq('team_id', teamId)
}
