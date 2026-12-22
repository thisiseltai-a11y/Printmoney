// Industries/categories — admin-editable rows, never hardcoded in UI, so
// enabling a second industry later is a data change. Cleaning's actual
// request form (app/post-request) is still hand-built against
// cleaning_requests' typed columns, not dynamically rendered from
// category_fields — see that table's comment in marketplace_schema.sql.
import { getSupabase, dbConfigured } from './supabase'

export interface Industry {
  id: number
  key: string
  name: string
  enabled: boolean
}

export interface Category {
  id: number
  industryId: number
  key: string
  name: string
  sortOrder: number
  enabled: boolean
}

export async function getEnabledIndustries(): Promise<Industry[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('industries').select('*').eq('enabled', true).order('sort_order')
  return (data ?? []).map((r) => ({ id: r.id, key: r.key, name: r.name, enabled: r.enabled }))
}

export async function getCategoriesForIndustry(industryKey: string): Promise<Category[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('categories')
    .select('*, industries!inner(key)')
    .eq('industries.key', industryKey)
    .eq('enabled', true)
    .order('sort_order')
  return ((data ?? []) as unknown as { id: number; industry_id: number; key: string; name: string; sort_order: number; enabled: boolean }[]).map(
    (r) => ({ id: r.id, industryId: r.industry_id, key: r.key, name: r.name, sortOrder: r.sort_order, enabled: r.enabled })
  )
}

export async function getCategoriesByIds(ids: number[]): Promise<Map<number, Category>> {
  const map = new Map<number, Category>()
  if (!dbConfigured() || ids.length === 0) return map
  const supabase = getSupabase()
  const { data } = await supabase.from('categories').select('*').in('id', Array.from(new Set(ids)))
  for (const r of data ?? []) {
    map.set(r.id, { id: r.id, industryId: r.industry_id, key: r.key, name: r.name, sortOrder: r.sort_order, enabled: r.enabled })
  }
  return map
}
