import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { getOpenStandalonePredictions } from '@/lib/predictions'
import { ensureSeasonPredictionsFresh } from '@/lib/predictionGeneration'

// Temporary diagnostic route — calls the real app functions directly
// (rather than reimplementing the queries) to find exactly where the
// standalone-debates path diverges from the raw-query result. Remove once
// resolved.
export async function GET() {
  const result: Record<string, unknown> = {}

  try {
    const rows = await getOpenStandalonePredictions(40)
    result.getOpenStandalonePredictions = { count: rows.length, sample: rows.slice(0, 2) }
  } catch (err) {
    result.getOpenStandalonePredictionsThrew = String(err)
  }

  try {
    await ensureSeasonPredictionsFresh()
    result.ensureSeasonPredictionsFresh = 'ok'
  } catch (err) {
    result.ensureSeasonPredictionsFreshThrew = String(err)
  }

  const supabase = getSupabase()
  const raw = await supabase
    .from('predictions')
    .select('*, options:prediction_options(id, label, sort_order)')
    .is('related_match_id', null)
    .eq('status', 'open')
    .order('id', { ascending: false })
    .limit(40)
  result.rawQueryWithJoin = {
    count: raw.data?.length ?? null,
    error: raw.error ? { message: raw.error.message, code: raw.error.code, details: raw.error.details, hint: raw.error.hint } : null,
  }

  return NextResponse.json(result)
}
