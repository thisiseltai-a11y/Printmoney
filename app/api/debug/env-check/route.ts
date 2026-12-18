import { NextResponse } from 'next/server'
import { dbConfigured } from '@/lib/supabase'

// Temporary diagnostic route — reports presence (not values) of required
// env vars to rule in/out "missing/blank in production" as the cause of
// predictions silently failing to generate. Remove once resolved.
export async function GET() {
  return NextResponse.json({
    dbConfigured: dbConfigured(),
    hasSupabaseUrl: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
    hasServiceRoleKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    hasAnonKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    hasFootballDataKey: !!process.env.FOOTBALL_DATA_API_KEY,
    supabaseUrlPrefix: (process.env.NEXT_PUBLIC_SUPABASE_URL || '').slice(0, 20),
  })
}
