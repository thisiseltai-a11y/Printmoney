// Public profile data + forecasting-record computation. Reads only (writes
// to user_profiles happen at signup — see app/(auth)/actions.ts).
import { getSupabase, dbConfigured } from './supabase'

export interface UserProfile {
  userId: string
  username: string
  avatarUrl: string | null
  bio: string | null
  favoriteTeamId: number | null
  favoriteTeamName: string | null
  createdAt: string
}

interface RawProfileRow {
  user_id: string
  username: string
  avatar_url: string | null
  bio: string | null
  favorite_team_id: number | null
  favorite_team_name: string | null
  created_at: string
}

function mapProfile(row: RawProfileRow): UserProfile {
  return {
    userId: row.user_id,
    username: row.username,
    avatarUrl: row.avatar_url,
    bio: row.bio,
    favoriteTeamId: row.favorite_team_id,
    favoriteTeamName: row.favorite_team_name,
    createdAt: row.created_at,
  }
}

export async function getUsername(userId: string): Promise<string | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('user_profiles').select('username').eq('user_id', userId).maybeSingle()
  return data?.username ?? null
}

export async function getProfileByUsername(username: string): Promise<UserProfile | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('username', username.toLowerCase())
    .maybeSingle()
  return data ? mapProfile(data) : null
}

// Batch lookup (username only) for rendering a list of user ids — chat
// messages, leaderboard rows — in one query instead of N.
export async function getUsernamesByIds(userIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  if (!dbConfigured() || userIds.length === 0) return map
  const supabase = getSupabase()
  const { data } = await supabase.from('user_profiles').select('user_id, username').in('user_id', Array.from(new Set(userIds)))
  for (const row of data ?? []) map.set(row.user_id, row.username)
  return map
}

export interface ForecastingRecord {
  resolved: number
  correct: number
  accuracyPct: number | null // null until there's at least one resolved prediction
}

const MIN_SAMPLE_FOR_ACCURACY = 1 // display sample size alongside accuracy regardless — see UI, which always shows "x / y"

export async function getForecastingRecord(userId: string): Promise<ForecastingRecord> {
  if (!dbConfigured()) return { resolved: 0, correct: 0, accuracyPct: null }
  const supabase = getSupabase()

  const { data } = await supabase
    .from('prediction_votes')
    .select('option_id, predictions!inner(status, resolved_option_id)')
    .eq('user_id', userId)
    .eq('predictions.status', 'resolved')

  const rows = (data ?? []) as unknown as { option_id: number; predictions: { resolved_option_id: number | null } }[]
  const resolved = rows.length
  const correct = rows.filter((r) => r.option_id === r.predictions.resolved_option_id).length
  const accuracyPct = resolved >= MIN_SAMPLE_FOR_ACCURACY ? Math.round((correct / resolved) * 100) : null
  return { resolved, correct, accuracyPct }
}

export interface RecentPredictionResult {
  predictionId: number
  title: string
  yourChoice: string
  correct: boolean
  resolvedAt: string | null
}

export interface LeaderboardRow {
  userId: string
  username: string
  resolved: number
  correct: number
  accuracyPct: number
}

// Resolved-predictions threshold for leaderboard eligibility — raw accuracy
// on 1-2 predictions isn't a meaningful signal (per the vision doc's own
// "minimum participation requirements" rule).
export const LEADERBOARD_MIN_RESOLVED = 5

// Aggregated in JS from raw vote rows rather than a SQL view/RPC this
// sandbox can't create ahead of time — fine at this scale; worth moving to
// a materialized view once the predictions/votes tables are large.
export async function getLeaderboard(limit = 50): Promise<LeaderboardRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('prediction_votes')
    .select('user_id, option_id, predictions!inner(status, resolved_option_id)')
    .eq('predictions.status', 'resolved')

  type Row = { user_id: string; option_id: number; predictions: { resolved_option_id: number | null } }
  const byUser = new Map<string, { resolved: number; correct: number }>()
  for (const row of (data ?? []) as unknown as Row[]) {
    const entry = byUser.get(row.user_id) ?? { resolved: 0, correct: 0 }
    entry.resolved++
    if (row.option_id === row.predictions.resolved_option_id) entry.correct++
    byUser.set(row.user_id, entry)
  }

  const eligible = Array.from(byUser.entries()).filter(([, v]) => v.resolved >= LEADERBOARD_MIN_RESOLVED)
  const usernames = await getUsernamesByIds(eligible.map(([userId]) => userId))

  return eligible
    .map(([userId, v]) => ({
      userId,
      username: usernames.get(userId) ?? 'Fan',
      resolved: v.resolved,
      correct: v.correct,
      accuracyPct: Math.round((v.correct / v.resolved) * 100),
    }))
    .sort((a, b) => b.accuracyPct - a.accuracyPct || b.resolved - a.resolved)
    .slice(0, limit)
}

export async function getRecentResolvedPredictions(userId: string, limit = 10): Promise<RecentPredictionResult[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  // Sorted client-side (not via a Supabase embedded-resource `.order()`,
  // which doesn't reliably reach a joined table's column) — fetch a
  // generous batch, sort by the real resolved_at, then slice.
  const { data } = await supabase
    .from('prediction_votes')
    .select(
      'option_id, prediction_options(label), predictions!inner(id, title, status, resolved_option_id, resolved_at)'
    )
    .eq('user_id', userId)
    .eq('predictions.status', 'resolved')
    .limit(limit * 5)

  type Row = {
    option_id: number
    prediction_options: { label: string } | null
    predictions: { id: number; title: string; resolved_option_id: number | null; resolved_at: string | null }
  }
  return ((data ?? []) as unknown as Row[])
    .map((r) => ({
      predictionId: r.predictions.id,
      title: r.predictions.title,
      yourChoice: r.prediction_options?.label ?? '—',
      correct: r.option_id === r.predictions.resolved_option_id,
      resolvedAt: r.predictions.resolved_at,
    }))
    .sort((a, b) => new Date(b.resolvedAt ?? 0).getTime() - new Date(a.resolvedAt ?? 0).getTime())
    .slice(0, limit)
}
