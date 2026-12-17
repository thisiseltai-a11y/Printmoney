import { createBrowserClient } from '@supabase/ssr'

// Browser-side Supabase client for the login/signup forms (Client
// Components) — distinct from lib/supabase/server.ts's cookie-aware server
// client, per @supabase/ssr's standard split.
export function createSupabaseBrowserClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
}
