import { getSupabase, dbConfigured } from './supabase'

export async function getSavedRequestIds(businessId: number): Promise<Set<number>> {
  if (!dbConfigured()) return new Set()
  const supabase = getSupabase()
  const { data } = await supabase.from('saved_opportunities').select('request_id').eq('business_id', businessId)
  return new Set((data ?? []).map((r) => r.request_id))
}

export async function saveOpportunity(businessId: number, requestId: number): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('saved_opportunities').upsert({ business_id: businessId, request_id: requestId }, { onConflict: 'business_id,request_id' })
}

export async function unsaveOpportunity(businessId: number, requestId: number): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('saved_opportunities').delete().eq('business_id', businessId).eq('request_id', requestId)
}

export async function getSavedRequestIdsList(businessId: number): Promise<number[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('saved_opportunities')
    .select('request_id')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
  return (data ?? []).map((r) => r.request_id)
}
