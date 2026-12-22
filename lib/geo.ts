// ZIP-centroid distance matching — no geocoding API, no per-lookup cost.
// See supabase/marketplace_schema.sql's `zip_centroids` table comment: the
// seeded rows are approximate South Florida city centers for development
// and launch testing, not survey-grade precision.
import { getSupabase, dbConfigured } from './supabase'

const EARTH_RADIUS_MILES = 3958.8

// Mirrors the `distance_miles` SQL function in marketplace_schema.sql —
// used here for in-JS sorting/filtering once a batch of rows (each with
// their own lat/lng) is already fetched, so we're not round-tripping to
// Postgres per comparison.
export function distanceMiles(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return EARTH_RADIUS_MILES * 2 * Math.asin(Math.sqrt(a))
}

export function isValidZip(zip: string): boolean {
  return /^\d{5}$/.test(zip.trim())
}

export interface ZipCentroid {
  zip: string
  lat: number
  lng: number
  city: string | null
  state: string | null
}

export async function getZipCentroid(zip: string): Promise<ZipCentroid | null> {
  if (!dbConfigured() || !isValidZip(zip)) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('zip_centroids').select('*').eq('zip', zip.trim()).maybeSingle()
  return data ? { zip: data.zip, lat: data.lat, lng: data.lng, city: data.city, state: data.state } : null
}

export async function getZipCentroids(zips: string[]): Promise<Map<string, ZipCentroid>> {
  const map = new Map<string, ZipCentroid>()
  const valid = Array.from(new Set(zips.map((z) => z.trim()).filter(isValidZip)))
  if (!dbConfigured() || valid.length === 0) return map
  const supabase = getSupabase()
  const { data } = await supabase.from('zip_centroids').select('*').in('zip', valid)
  for (const row of data ?? []) map.set(row.zip, { zip: row.zip, lat: row.lat, lng: row.lng, city: row.city, state: row.state })
  return map
}
