// Business logo/cover/portfolio photo uploads — always through the
// service-role client, never a direct client upload to Storage, so there's
// no client-facing Storage write policy (see supabase/marketplace_schema.sql's
// comment on the business-media bucket).
import { getSupabase, dbConfigured } from './supabase'

const BUCKET = 'business-media'
const MAX_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export class BusinessMediaError extends Error {}

function extensionFor(contentType: string): string {
  if (contentType === 'image/png') return 'png'
  if (contentType === 'image/webp') return 'webp'
  return 'jpg'
}

// Validates and uploads one image, returning its public URL. `slot` scopes
// the storage path per business + purpose (logo/cover/portfolio-<n>) so a
// re-upload of the same slot overwrites rather than accumulating orphans.
export async function uploadBusinessImage(businessId: number, file: File, slot: string): Promise<string> {
  if (!dbConfigured()) throw new BusinessMediaError('Marketplace database is not configured.')
  if (!ALLOWED_TYPES.has(file.type)) throw new BusinessMediaError('Please upload a JPG, PNG, or WEBP image.')
  if (file.size > MAX_BYTES) throw new BusinessMediaError('Image is too large (5MB max).')

  const supabase = getSupabase()
  const path = `${businessId}/${slot}.${extensionFor(file.type)}`
  const buffer = Buffer.from(await file.arrayBuffer())

  const { error } = await supabase.storage.from(BUCKET).upload(path, buffer, {
    contentType: file.type,
    upsert: true,
  })
  if (error) throw new BusinessMediaError(error.message)

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  // Cache-bust so a re-upload to the same slot shows immediately instead of
  // the previous image lingering in the browser/CDN cache.
  return `${data.publicUrl}?v=${Date.now()}`
}
