// Read-only query helpers for the /admin oversight dashboard. Kept separate
// from lib/admin.ts (auth) and lib/predictionGeneration.ts (the engine
// itself) — this file is purely "what does the dashboard show."
import { getSupabase, dbConfigured } from './supabase'

export interface AdminOverviewCounts {
  byStatus: Record<string, number>
  byCategory: Record<string, number>
  total: number
}

export async function getAdminOverviewCounts(): Promise<AdminOverviewCounts> {
  if (!dbConfigured()) return { byStatus: {}, byCategory: {}, total: 0 }
  const supabase = getSupabase()
  const { data } = await supabase.from('predictions').select('status, category')
  const byStatus: Record<string, number> = {}
  const byCategory: Record<string, number> = {}
  for (const row of data ?? []) {
    byStatus[row.status] = (byStatus[row.status] ?? 0) + 1
    byCategory[row.category] = (byCategory[row.category] ?? 0) + 1
  }
  return { byStatus, byCategory, total: data?.length ?? 0 }
}

export interface GenerationRunRow {
  id: number
  startedAt: string
  finishedAt: string | null
  templatesRun: string[]
  generatedCount: number
  skippedCount: number
  resolvedCount: number
  errors: string[]
}

export async function getRecentGenerationRuns(limit = 10): Promise<GenerationRunRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('generation_runs').select('*').order('started_at', { ascending: false }).limit(limit)
  return (data ?? []).map((r) => ({
    id: r.id,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    templatesRun: r.templates_run ?? [],
    generatedCount: r.generated_count,
    skippedCount: r.skipped_count,
    resolvedCount: r.resolved_count,
    errors: r.errors ?? [],
  }))
}

export interface AdminPredictionRow {
  id: number
  category: string
  templateKey: string | null
  title: string
  status: string
  competitionCode: string | null
  season: number | null
  featured: boolean
  source: string
  closesAt: string
  createdAt: string
}

export async function listAdminPredictions(filter: { status?: string; category?: string } = {}, limit = 50): Promise<AdminPredictionRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  let query = supabase
    .from('predictions')
    .select('id, category, template_key, title, status, competition_code, season, featured, source, closes_at, created_at')
    .order('id', { ascending: false })
    .limit(limit)
  if (filter.status) query = query.eq('status', filter.status)
  if (filter.category) query = query.eq('category', filter.category)
  const { data } = await query
  return (data ?? []).map((r) => ({
    id: r.id,
    category: r.category,
    templateKey: r.template_key,
    title: r.title,
    status: r.status,
    competitionCode: r.competition_code,
    season: r.season,
    featured: r.featured,
    source: r.source,
    closesAt: r.closes_at,
    createdAt: r.created_at,
  }))
}

export interface PredictionOptionRow {
  id: number
  label: string
  sortOrder: number
}

export async function getAdminPredictionOptions(predictionId: number): Promise<PredictionOptionRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('prediction_options').select('id, label, sort_order').eq('prediction_id', predictionId).order('sort_order')
  return (data ?? []).map((r) => ({ id: r.id, label: r.label, sortOrder: r.sort_order }))
}

export interface PlayerSyncRow {
  playerId: number
  playerName: string
  teamName: string | null
  competitionCode: string
  appearances: number
  goals: number
  updatedAt: string | null
}

// Self-serve answer to "why does this player's goal count look low" — look
// up the actual synced row(s) directly instead of guessing from outside.
export async function searchPlayerSyncRows(query: string, season: number): Promise<PlayerSyncRow[]> {
  if (!dbConfigured() || !query.trim()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('fd_player_stats')
    .select('player_id, player_name, team_name, competition_code, appearances, goals, updated_at')
    .eq('season', season)
    .ilike('player_name', `%${query.trim()}%`)
    .order('goals', { ascending: false })
    .limit(20)
  return (data ?? []).map((r) => ({
    playerId: r.player_id,
    playerName: r.player_name,
    teamName: r.team_name,
    competitionCode: r.competition_code,
    appearances: r.appearances,
    goals: r.goals,
    updatedAt: r.updated_at,
  }))
}

export interface SyncRunRow {
  id: number
  trigger: 'cron' | 'manual'
  fullSquad: boolean
  status: 'running' | 'completed' | 'failed'
  startedAt: string
  finishedAt: string | null
  matchesProcessed: number
  errors: string[]
}

export async function getRecentSyncRuns(limit = 10): Promise<SyncRunRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('sync_runs').select('*').order('started_at', { ascending: false }).limit(limit)
  return (data ?? []).map((r) => ({
    id: r.id,
    trigger: r.trigger,
    fullSquad: r.full_squad,
    status: r.status,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    matchesProcessed: r.matches_processed,
    errors: Array.isArray(r.errors) ? r.errors.map(String) : [],
  }))
}

// "Is a sync running right now" per sync_runs' own mutual-exclusion lock
// (see lib/footballDataSync.ts's acquireRunLock) — used to warn before a
// manual "Run sync now" click that would just be told to stand down, and
// to show the admin something is actually in flight rather than stalled.
export async function getRunningSyncRun(): Promise<SyncRunRow | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('sync_runs').select('*').eq('status', 'running').maybeSingle()
  if (!data) return null
  return {
    id: data.id,
    trigger: data.trigger,
    fullSquad: data.full_squad,
    status: data.status,
    startedAt: data.started_at,
    finishedAt: data.finished_at,
    matchesProcessed: data.matches_processed,
    errors: Array.isArray(data.errors) ? data.errors.map(String) : [],
  }
}

export interface SyncHealth {
  competitionCode: string
  total: number
  processed: number
  pending: number
  unverified: number
  // Matches processed per hour, averaged over recent completed runs — null
  // until there's at least one completed run with real elapsed time to
  // measure, rather than pretending to know a speed from zero data.
  matchesPerHour: number | null
  etaHours: number | null
  lastSuccessfulSyncAt: string | null
}

// Everything the admin dashboard needs to answer "is this actually
// catching up, and how fast" without guessing — all derived from real
// sync_runs/fd_sync_queue rows, never a hardcoded estimate.
export async function getSyncHealth(codes: readonly string[]): Promise<SyncHealth[]> {
  if (!dbConfigured()) {
    return codes.map((c) => ({
      competitionCode: c,
      total: 0,
      processed: 0,
      pending: 0,
      unverified: 0,
      matchesPerHour: null,
      etaHours: null,
      lastSuccessfulSyncAt: null,
    }))
  }
  const supabase = getSupabase()

  const { data: completedRuns } = await supabase
    .from('sync_runs')
    .select('started_at, finished_at, matches_processed')
    .eq('status', 'completed')
    .order('started_at', { ascending: false })
    .limit(20)

  const timedRuns = (completedRuns ?? []).filter((r) => r.finished_at && r.matches_processed > 0)
  const totalMatches = timedRuns.reduce((sum, r) => sum + r.matches_processed, 0)
  const totalMs = timedRuns.reduce((sum, r) => sum + (new Date(r.finished_at!).getTime() - new Date(r.started_at).getTime()), 0)
  const matchesPerHour = totalMs > 0 ? (totalMatches / totalMs) * 3_600_000 : null

  const lastSuccessfulSyncAt = completedRuns?.[0]?.finished_at ?? null

  return Promise.all(
    codes.map(async (competitionCode) => {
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
      const pending = t - p
      const unverified = typeof unverifiedCount === 'number' ? unverifiedCount : 0
      const etaHours = matchesPerHour && matchesPerHour > 0 && pending > 0 ? pending / matchesPerHour : pending > 0 ? null : 0
      return { competitionCode, total: t, processed: p, pending, unverified, matchesPerHour, etaHours, lastSuccessfulSyncAt }
    })
  )
}

export interface AuditLogRow {
  id: number
  adminUserId: string | null
  action: string
  targetType: string
  targetId: string | null
  detail: Record<string, unknown> | null
  createdAt: string
}

export async function listAuditLog(limit = 50): Promise<AuditLogRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('admin_audit_log').select('*').order('created_at', { ascending: false }).limit(limit)
  return (data ?? []).map((r) => ({
    id: r.id,
    adminUserId: r.admin_user_id,
    action: r.action,
    targetType: r.target_type,
    targetId: r.target_id,
    detail: r.detail,
    createdAt: r.created_at,
  }))
}
