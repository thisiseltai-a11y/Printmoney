import { NextResponse } from 'next/server'
import { dbConfigured, getSupabase } from '@/lib/supabase'

// Temporary diagnostic route — reports presence (not values) of required
// env vars, plus a live Supabase round-trip, to rule in/out "missing/wrong
// creds" or "migration not run" as the cause of predictions silently
// failing to generate. Remove once resolved.
export async function GET() {
  const result: Record<string, unknown> = {
    dbConfigured: dbConfigured(),
    hasSupabaseUrl: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
    hasServiceRoleKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    hasAnonKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    hasFootballDataKey: !!process.env.FOOTBALL_DATA_API_KEY,
    supabaseUrlPrefix: (process.env.NEXT_PUBLIC_SUPABASE_URL || '').slice(0, 20),
  }

  if (dbConfigured()) {
    const supabase = getSupabase()

    const predictionsCount = await supabase.from('predictions').select('id', { count: 'exact', head: true })
    result.predictionsQuery = {
      count: predictionsCount.count,
      error: predictionsCount.error ? { message: predictionsCount.error.message, code: predictionsCount.error.code } : null,
    }

    const matchPredictionsCount = await supabase
      .from('predictions')
      .select('id', { count: 'exact', head: true })
      .eq('category', 'match')
    result.matchPredictionsQuery = {
      count: matchPredictionsCount.count,
      error: matchPredictionsCount.error
        ? { message: matchPredictionsCount.error.message, code: matchPredictionsCount.error.code }
        : null,
    }

    const generationRuns = await supabase.from('generation_runs').select('id', { count: 'exact', head: true })
    result.generationRunsTableExists = {
      count: generationRuns.count,
      error: generationRuns.error ? { message: generationRuns.error.message, code: generationRuns.error.code } : null,
    }

    const adminAudit = await supabase.from('admin_audit_log').select('id', { count: 'exact', head: true })
    result.adminAuditTableExists = {
      count: adminAudit.count,
      error: adminAudit.error ? { message: adminAudit.error.message, code: adminAudit.error.code } : null,
    }

    const standaloneExact = await supabase
      .from('predictions')
      .select('id', { count: 'exact', head: true })
      .is('related_match_id', null)
      .eq('status', 'open')
    result.standaloneOpenQuery = {
      count: standaloneExact.count,
      error: standaloneExact.error ? { message: standaloneExact.error.message, code: standaloneExact.error.code } : null,
    }

    const standaloneAnyStatus = await supabase
      .from('predictions')
      .select('id', { count: 'exact', head: true })
      .is('related_match_id', null)
    result.standaloneAnyStatusQuery = {
      count: standaloneAnyStatus.count,
      error: standaloneAnyStatus.error
        ? { message: standaloneAnyStatus.error.message, code: standaloneAnyStatus.error.code }
        : null,
    }

    const statusSample = await supabase.from('predictions').select('status, category, related_match_id').limit(500)
    if (statusSample.data) {
      const statusCounts: Record<string, number> = {}
      for (const row of statusSample.data) {
        statusCounts[row.status] = (statusCounts[row.status] ?? 0) + 1
      }
      result.statusBreakdown = statusCounts
      result.sampleRows = statusSample.data.slice(0, 5)
    }
    result.statusSampleError = statusSample.error
      ? { message: statusSample.error.message, code: statusSample.error.code }
      : null
  }

  return NextResponse.json(result)
}
