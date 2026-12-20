import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// First-touch ad attribution: captured once per visitor from whichever
// utm_* params are on the URL that first brought them in (typically the ad
// click), never overwritten by a later organic visit. Read server-side at
// signup (app/(auth)/actions.ts) to fill user_profiles.signup_utm_* —
// nothing else reads this cookie, and it's never exposed to client JS.
const ATTRIBUTION_COOKIE = 'byt_attr'
const ATTRIBUTION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30

function captureAttribution(request: NextRequest, response: NextResponse) {
  if (request.cookies.has(ATTRIBUTION_COOKIE)) return
  const params = request.nextUrl.searchParams
  const source = params.get('utm_source')
  const medium = params.get('utm_medium')
  const campaign = params.get('utm_campaign')
  if (!source && !medium && !campaign) return
  response.cookies.set(ATTRIBUTION_COOKIE, JSON.stringify({ source, medium, campaign }), {
    maxAge: ATTRIBUTION_MAX_AGE_SECONDS,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  })
}

// Anonymous, first-party visitor id for the admin analytics dashboard (see
// app/api/track/route.ts and lib/adminAnalytics.ts) — a random UUID, not
// tied to any identity, never sent to a third party. Minted once and kept
// for a year so repeat visits count as the same visitor; never
// regenerated once set, so it's stable across sessions on the same
// browser.
const VISITOR_COOKIE = 'byt_vid'
const VISITOR_MAX_AGE_SECONDS = 60 * 60 * 24 * 365

function captureVisitorId(request: NextRequest, response: NextResponse) {
  if (request.cookies.has(VISITOR_COOKIE)) return
  response.cookies.set(VISITOR_COOKIE, crypto.randomUUID(), {
    maxAge: VISITOR_MAX_AGE_SECONDS,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  })
}

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  // Auth isn't configured in every environment (e.g. this sandbox) — skip
  // the refresh rather than throwing on a missing env var.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    captureAttribution(request, supabaseResponse)
    captureVisitorId(request, supabaseResponse)
    return supabaseResponse
  }

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options))
      },
    },
  })

  // Refreshes the session cookie if it's expired — required so Server
  // Components (which can only read cookies, not write them) see a valid
  // session.
  await supabase.auth.getUser()

  captureAttribution(request, supabaseResponse)
  captureVisitorId(request, supabaseResponse)
  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
