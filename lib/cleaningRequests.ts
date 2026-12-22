import { getSupabase, dbConfigured } from './supabase'
import { getZipCentroid, distanceMiles } from './geo'
import { getPlatformSetting } from './platformSettings'

export type RequestStatus = 'active' | 'pending_reconfirmation' | 'completed' | 'closed' | 'expired'
export type RequestFrequency = 'one_time' | 'weekly' | 'biweekly' | 'monthly' | 'not_sure'

export interface CleaningRequest {
  id: number
  consumerId: string
  categoryId: number
  zip: string
  lat: number | null
  lng: number | null
  propertyType: string | null
  bedrooms: number | null
  bathrooms: number | null
  frequency: RequestFrequency
  preferredDate: string | null
  budgetCents: number | null
  openToQuotes: boolean
  details: string | null
  status: RequestStatus
  publishedAt: string
  lastConfirmedAt: string
  closesAt: string | null
  createdAt: string
}

interface RawRequestRow {
  id: number
  consumer_id: string
  category_id: number
  zip: string
  lat: number | null
  lng: number | null
  property_type: string | null
  bedrooms: number | null
  bathrooms: number | null
  frequency: RequestFrequency
  preferred_date: string | null
  budget_cents: number | null
  open_to_quotes: boolean
  details: string | null
  status: RequestStatus
  published_at: string
  last_confirmed_at: string
  closes_at: string | null
  created_at: string
}

function mapRequest(row: RawRequestRow): CleaningRequest {
  return {
    id: row.id,
    consumerId: row.consumer_id,
    categoryId: row.category_id,
    zip: row.zip,
    lat: row.lat,
    lng: row.lng,
    propertyType: row.property_type,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    frequency: row.frequency,
    preferredDate: row.preferred_date,
    budgetCents: row.budget_cents,
    openToQuotes: row.open_to_quotes,
    details: row.details,
    status: row.status,
    publishedAt: row.published_at,
    lastConfirmedAt: row.last_confirmed_at,
    closesAt: row.closes_at,
    createdAt: row.created_at,
  }
}

export async function getRecentActiveRequests(limit = 6): Promise<CleaningRequest[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('cleaning_requests')
    .select('*')
    .eq('status', 'active')
    .order('published_at', { ascending: false })
    .limit(limit)
  return (data ?? []).map(mapRequest)
}

export async function getRequestById(id: number): Promise<CleaningRequest | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('cleaning_requests').select('*').eq('id', id).maybeSingle()
  return data ? mapRequest(data) : null
}

export async function getRequestsByIds(ids: number[]): Promise<Map<number, CleaningRequest>> {
  const map = new Map<number, CleaningRequest>()
  if (!dbConfigured() || ids.length === 0) return map
  const supabase = getSupabase()
  const { data } = await supabase.from('cleaning_requests').select('*').in('id', Array.from(new Set(ids)))
  for (const row of data ?? []) map.set(row.id, mapRequest(row))
  return map
}

export async function getRequestsByConsumer(consumerId: string): Promise<CleaningRequest[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('cleaning_requests')
    .select('*')
    .eq('consumer_id', consumerId)
    .order('created_at', { ascending: false })
  return (data ?? []).map(mapRequest)
}

export interface ActiveRequestsFilter {
  categoryId?: number
  zip?: string
  maxDistanceMiles?: number
  limit?: number
}

// Opportunity-feed query (Phase 6 uses this) — filters to active requests,
// optionally within a distance of a ZIP. Distance filtering happens in JS
// after fetching a bounded batch, same tradeoff lib/userProfiles.ts
// already makes for leaderboard aggregation: fine at this scale, worth a
// real geo index later.
export async function listActiveRequests(filter: ActiveRequestsFilter): Promise<(CleaningRequest & { distanceMiles: number | null })[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  let query = supabase.from('cleaning_requests').select('*').eq('status', 'active').order('published_at', { ascending: false })
  if (filter.categoryId) query = query.eq('category_id', filter.categoryId)
  query = query.limit(filter.limit ?? 100)

  const { data } = await query
  const requests = (data ?? []).map(mapRequest)

  if (!filter.zip) return requests.map((r) => ({ ...r, distanceMiles: null }))

  const centroid = await getZipCentroid(filter.zip)
  if (!centroid) return requests.map((r) => ({ ...r, distanceMiles: null }))

  const withDistance = requests.map((r) => ({
    ...r,
    distanceMiles: r.lat != null && r.lng != null ? distanceMiles(centroid.lat, centroid.lng, r.lat, r.lng) : null,
  }))

  if (filter.maxDistanceMiles) {
    return withDistance.filter((r) => r.distanceMiles === null || r.distanceMiles <= filter.maxDistanceMiles!)
  }
  return withDistance.sort((a, b) => (a.distanceMiles ?? Infinity) - (b.distanceMiles ?? Infinity))
}

export class CleaningRequestError extends Error {}

export interface CreateRequestInput {
  consumerId: string
  categoryId: number
  zip: string
  propertyType?: string | null
  bedrooms?: number | null
  bathrooms?: number | null
  frequency: RequestFrequency
  preferredDate?: string | null
  budgetCents?: number | null
  openToQuotes?: boolean
  details?: string | null
}

export async function createRequest(input: CreateRequestInput): Promise<CleaningRequest> {
  if (!dbConfigured()) throw new CleaningRequestError('Marketplace database is not configured.')
  const supabase = getSupabase()

  const centroid = await getZipCentroid(input.zip)
  const closesAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()

  const { data, error } = await supabase
    .from('cleaning_requests')
    .insert({
      consumer_id: input.consumerId,
      category_id: input.categoryId,
      zip: input.zip.trim(),
      lat: centroid?.lat ?? null,
      lng: centroid?.lng ?? null,
      property_type: input.propertyType ?? null,
      bedrooms: input.bedrooms ?? null,
      bathrooms: input.bathrooms ?? null,
      frequency: input.frequency,
      preferred_date: input.preferredDate ?? null,
      budget_cents: input.budgetCents ?? null,
      open_to_quotes: input.openToQuotes ?? false,
      details: input.details?.trim() || null,
      closes_at: closesAt,
    })
    .select('*')
    .single()

  if (error || !data) throw new CleaningRequestError(error?.message ?? 'Could not create the request.')
  return mapRequest(data)
}

export async function setRequestStatus(requestId: number, consumerId: string, status: RequestStatus): Promise<void> {
  if (!dbConfigured()) throw new CleaningRequestError('Marketplace database is not configured.')
  const supabase = getSupabase()
  const patch: Record<string, unknown> = { status }
  if (status === 'active') patch.last_confirmed_at = new Date().toISOString()
  const { error } = await supabase.from('cleaning_requests').update(patch).eq('id', requestId).eq('consumer_id', consumerId)
  if (error) throw new CleaningRequestError(error.message)
}

// Lifecycle sweep (run by app/api/cron/sweep-requests): a long-untouched
// active request nudges the consumer to reconfirm it's still live, and a
// request past its closes_at window expires outright — both intervals
// are admin-configurable via platform_settings, never hardcoded.
export async function sweepRequestLifecycle(): Promise<{ reconfirm: number; expired: number }> {
  if (!dbConfigured()) return { reconfirm: 0, expired: 0 }
  const supabase = getSupabase()
  const reconfirmIntervalDays = await getPlatformSetting('reconfirmation_interval_days', 14)
  const reconfirmCutoff = new Date(Date.now() - reconfirmIntervalDays * 24 * 60 * 60 * 1000).toISOString()
  const now = new Date().toISOString()

  const { data: toReconfirm } = await supabase
    .from('cleaning_requests')
    .update({ status: 'pending_reconfirmation' })
    .eq('status', 'active')
    .lt('last_confirmed_at', reconfirmCutoff)
    .select('id')

  const { data: toExpire } = await supabase
    .from('cleaning_requests')
    .update({ status: 'expired' })
    .in('status', ['active', 'pending_reconfirmation'])
    .not('closes_at', 'is', null)
    .lt('closes_at', now)
    .select('id')

  return { reconfirm: toReconfirm?.length ?? 0, expired: toExpire?.length ?? 0 }
}
