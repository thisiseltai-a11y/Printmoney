import { NextResponse, type NextRequest } from 'next/server'
import { getSupabase, dbConfigured } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/supabase/server'
import { isAdminEmail } from '@/lib/admin'

// Single-insert, fire-and-forget pageview sink for the admin analytics
// dashboard (see lib/adminAnalytics.ts) — never awaited by the client
// (components/AnalyticsBeacon.tsx uses sendBeacon), and any failure here
// is swallowed so a tracking hiccup can never affect the page itself.
// Always returns 204 with no body, success or not, so the beacon never has
// anything to handle.
const BOT_UA_PATTERN =
  /bot|crawler|spider|facebookexternalhit|bingpreview|slurp|baiduspider|yandexbot|duckduckbot|petalbot|ahrefsbot|semrushbot|mj12bot|headlesschrome/i

function deviceType(userAgent: string): 'mobile' | 'desktop' {
  return /mobile|android|iphone|ipad|ipod/i.test(userAgent) ? 'mobile' : 'desktop'
}

// Mirrors readAttribution() in app/(auth)/actions.ts — kept separate since
// one runs in a route handler and the other in a server action, but both
// just parse the same byt_attr cookie middleware.ts sets.
function readAttribution(raw: string | undefined): { source: string | null; medium: string | null; campaign: string | null } {
  if (!raw) return { source: null, medium: null, campaign: null }
  try {
    const parsed = JSON.parse(raw)
    return { source: parsed.source ?? null, medium: parsed.medium ?? null, campaign: parsed.campaign ?? null }
  } catch {
    return { source: null, medium: null, campaign: null }
  }
}

export async function POST(request: NextRequest) {
  if (!dbConfigured()) return new NextResponse(null, { status: 204 })

  const userAgent = request.headers.get('user-agent') ?? ''
  if (BOT_UA_PATTERN.test(userAgent)) return new NextResponse(null, { status: 204 })

  const visitorId = request.cookies.get('byt_vid')?.value
  if (!visitorId) return new NextResponse(null, { status: 204 })

  let body: { path?: unknown; referrer?: unknown }
  try {
    body = await request.json()
  } catch {
    return new NextResponse(null, { status: 204 })
  }
  const path = typeof body.path === 'string' ? body.path.slice(0, 500) : null
  if (!path) return new NextResponse(null, { status: 204 })

  // Excludes the admin's own browsing from visitor/traffic numbers —
  // checked after the cheap bot/missing-cookie bails so we only pay for
  // the auth lookup when a real insert is actually on the table.
  const user = await getCurrentUser()
  if (isAdminEmail(user?.email)) return new NextResponse(null, { status: 204 })

  const attribution = readAttribution(request.cookies.get('byt_attr')?.value)
  let referrerHost: string | null = null
  if (typeof body.referrer === 'string' && body.referrer) {
    try {
      referrerHost = new URL(body.referrer).host || null
    } catch {
      referrerHost = null
    }
  }

  try {
    const supabase = getSupabase()
    await supabase.from('analytics_events').insert({
      visitor_id: visitorId,
      user_id: user?.id ?? null,
      event_type: 'page_view',
      path,
      referrer_host: referrerHost,
      utm_source: attribution.source,
      utm_medium: attribution.medium,
      utm_campaign: attribution.campaign,
      device_type: deviceType(userAgent),
      country: request.headers.get('x-vercel-ip-country') ?? null,
    })
  } catch {
    // best-effort — see top-of-file note
  }

  return new NextResponse(null, { status: 204 })
}
