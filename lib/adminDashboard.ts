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
