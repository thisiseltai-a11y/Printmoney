import { getSupabase, dbConfigured } from './supabase'
import { getZipCentroid, distanceMiles } from './geo'

export interface BusinessProfile {
  id: number
  userId: string
  businessName: string
  description: string | null
  zip: string | null
  lat: number | null
  lng: number | null
  serviceRadiusMiles: number
  categoryIds: number[]
  logoUrl: string | null
  coverUrl: string | null
  website: string | null
  verificationStatus: 'unverified' | 'verified'
  createdAt: string
}

interface RawBusinessRow {
  id: number
  user_id: string
  business_name: string
  description: string | null
  zip: string | null
  lat: number | null
  lng: number | null
  service_radius_miles: number
  category_ids: number[]
  logo_url: string | null
  cover_url: string | null
  website: string | null
  verification_status: 'unverified' | 'verified'
  created_at: string
}

function mapBusiness(row: RawBusinessRow): BusinessProfile {
  return {
    id: row.id,
    userId: row.user_id,
    businessName: row.business_name,
    description: row.description,
    zip: row.zip,
    lat: row.lat,
    lng: row.lng,
    serviceRadiusMiles: row.service_radius_miles,
    categoryIds: row.category_ids ?? [],
    logoUrl: row.logo_url,
    coverUrl: row.cover_url,
    website: row.website,
    verificationStatus: row.verification_status,
    createdAt: row.created_at,
  }
}

export async function getBusinessProfileByUserId(userId: string): Promise<BusinessProfile | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('business_profiles').select('*').eq('user_id', userId).maybeSingle()
  return data ? mapBusiness(data) : null
}

export async function getBusinessProfileById(id: number): Promise<BusinessProfile | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('business_profiles').select('*').eq('id', id).maybeSingle()
  return data ? mapBusiness(data) : null
}

export interface CreateBusinessInput {
  userId: string
  businessName: string
  description?: string | null
  zip?: string | null
  serviceRadiusMiles?: number
  categoryIds?: number[]
  website?: string | null
}

export class BusinessProfileError extends Error {}

export async function createBusinessProfile(input: CreateBusinessInput): Promise<BusinessProfile> {
  if (!dbConfigured()) throw new BusinessProfileError('Marketplace database is not configured.')
  const supabase = getSupabase()

  const existing = await getBusinessProfileByUserId(input.userId)
  if (existing) throw new BusinessProfileError('A business profile already exists for this account.')

  const name = input.businessName.trim()
  if (name.length < 2) throw new BusinessProfileError('Business name is too short.')

  let lat: number | null = null
  let lng: number | null = null
  if (input.zip) {
    const centroid = await getZipCentroid(input.zip)
    if (centroid) {
      lat = centroid.lat
      lng = centroid.lng
    }
  }

  const { data, error } = await supabase
    .from('business_profiles')
    .insert({
      user_id: input.userId,
      business_name: name,
      description: input.description?.trim() || null,
      zip: input.zip?.trim() || null,
      lat,
      lng,
      service_radius_miles: input.serviceRadiusMiles ?? 15,
      category_ids: input.categoryIds ?? [],
      website: input.website?.trim() || null,
    })
    .select('*')
    .single()

  if (error || !data) throw new BusinessProfileError(error?.message ?? 'Could not create business profile.')
  return mapBusiness(data)
}

export interface UpdateBusinessInput {
  businessName?: string
  description?: string | null
  zip?: string | null
  serviceRadiusMiles?: number
  categoryIds?: number[]
  website?: string | null
  logoUrl?: string | null
  coverUrl?: string | null
}

export async function updateBusinessProfile(businessId: number, input: UpdateBusinessInput): Promise<void> {
  if (!dbConfigured()) throw new BusinessProfileError('Marketplace database is not configured.')
  const supabase = getSupabase()

  const patch: Record<string, unknown> = {}
  if (input.businessName !== undefined) patch.business_name = input.businessName.trim()
  if (input.description !== undefined) patch.description = input.description?.trim() || null
  if (input.serviceRadiusMiles !== undefined) patch.service_radius_miles = input.serviceRadiusMiles
  if (input.categoryIds !== undefined) patch.category_ids = input.categoryIds
  if (input.website !== undefined) patch.website = input.website?.trim() || null
  if (input.logoUrl !== undefined) patch.logo_url = input.logoUrl
  if (input.coverUrl !== undefined) patch.cover_url = input.coverUrl

  if (input.zip !== undefined) {
    patch.zip = input.zip?.trim() || null
    if (input.zip) {
      const centroid = await getZipCentroid(input.zip)
      patch.lat = centroid?.lat ?? null
      patch.lng = centroid?.lng ?? null
    } else {
      patch.lat = null
      patch.lng = null
    }
  }

  const { error } = await supabase.from('business_profiles').update(patch).eq('id', businessId)
  if (error) throw new BusinessProfileError(error.message)
}

export async function listBusinessesForCategory(categoryId: number): Promise<BusinessProfile[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('business_profiles').select('*').contains('category_ids', [categoryId])
  return (data ?? []).map(mapBusiness)
}

export async function listAllBusinesses(limit = 200): Promise<BusinessProfile[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('business_profiles').select('*').order('created_at', { ascending: false }).limit(limit)
  return (data ?? []).map(mapBusiness)
}

export interface BusinessDirectoryFilter {
  categoryId?: number
  zip?: string
  limit?: number
}

// Directory listing (Phase 5) — browsable without login, optionally
// filtered by category and sorted by distance from a ZIP. Same
// fetch-a-batch-then-filter-in-JS tradeoff as listActiveRequests in
// lib/cleaningRequests.ts.
export async function listBusinessDirectory(
  filter: BusinessDirectoryFilter
): Promise<(BusinessProfile & { distanceMiles: number | null })[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  let query = supabase.from('business_profiles').select('*').order('created_at', { ascending: false }).limit(filter.limit ?? 100)
  if (filter.categoryId) query = query.contains('category_ids', [filter.categoryId])

  const { data } = await query
  const businesses = (data ?? []).map(mapBusiness)

  if (!filter.zip) return businesses.map((b) => ({ ...b, distanceMiles: null }))

  const centroid = await getZipCentroid(filter.zip)
  if (!centroid) return businesses.map((b) => ({ ...b, distanceMiles: null }))

  return businesses
    .map((b) => ({
      ...b,
      distanceMiles: b.lat != null && b.lng != null ? distanceMiles(centroid.lat, centroid.lng, b.lat, b.lng) : null,
    }))
    .sort((a, b) => (a.distanceMiles ?? Infinity) - (b.distanceMiles ?? Infinity))
}

export interface PortfolioPhoto {
  id: number
  businessId: number
  url: string
  sortOrder: number
}

export async function getPortfolioPhotos(businessId: number): Promise<PortfolioPhoto[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('business_portfolio_photos')
    .select('*')
    .eq('business_id', businessId)
    .order('sort_order', { ascending: true })
  return (data ?? []).map((r) => ({ id: r.id, businessId: r.business_id, url: r.url, sortOrder: r.sort_order }))
}

const MAX_PORTFOLIO_PHOTOS = 12

export async function addPortfolioPhoto(businessId: number, url: string): Promise<void> {
  if (!dbConfigured()) throw new BusinessProfileError('Marketplace database is not configured.')
  const supabase = getSupabase()
  const existing = await getPortfolioPhotos(businessId)
  if (existing.length >= MAX_PORTFOLIO_PHOTOS) {
    throw new BusinessProfileError(`You can add up to ${MAX_PORTFOLIO_PHOTOS} portfolio photos.`)
  }
  const nextOrder = existing.length > 0 ? Math.max(...existing.map((p) => p.sortOrder)) + 1 : 0
  const { error } = await supabase.from('business_portfolio_photos').insert({ business_id: businessId, url, sort_order: nextOrder })
  if (error) throw new BusinessProfileError(error.message)
}

export async function removePortfolioPhoto(photoId: number, businessId: number): Promise<void> {
  if (!dbConfigured()) throw new BusinessProfileError('Marketplace database is not configured.')
  const supabase = getSupabase()
  const { error } = await supabase.from('business_portfolio_photos').delete().eq('id', photoId).eq('business_id', businessId)
  if (error) throw new BusinessProfileError(error.message)
}
