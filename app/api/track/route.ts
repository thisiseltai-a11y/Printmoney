import { NextResponse, type NextRequest } from 'next/server'
import { getSupabase, dbConfigured } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/supabase/server'
import { isAdminEmail, isInternalTraffic, INTERNAL_TRAFFIC_COOKIE } from '@/lib/admin'

// Single-insert, fire-and-forget event sink for the admin analytics
// dashboard (see lib/adminAnalytics.ts) — never awaited by the client
// (components/AnalyticsBeacon.tsx, components/EngagementTracker.tsx use
// sendBeacon), and any failure here is swallowed so a tracking hiccup can
// never affect the page itself. Always returns 204 with no body, success
// or not, so the beacon never has anything to handle.
//
// Admin and "internal" (opted-in via byt_internal cookie) traffic is
// still INSERTED, just tagged is_admin/is_internal — so the dashboard's
// include/exclude-internal-traffic toggle has something to toggle,
// instead of that traffic being invisible and unrecoverable. Bots and
// non-production environments are skipped entirely: there's no
// legitimate reason to ever want to include either.
const BOT_UA_PATTERN =
  /bot|crawler|spider|facebookexternalhit|bingpreview|slurp|baiduspider|yandexbot|duckduckbot|petalbot|ahrefsbot|semrushbot|mj12bot|headlesschrome|playwright|puppeteer|selenium|phantomjs|lighthouse|pingdom|uptimerobot|gptbot|ccbot|claudebot|perplexitybot|bytespider|applebot|discordbot|telegrambot|whatsapp/i

const MAX_ENGAGED_SECONDS = 14_400

function isProductionTraffic(): boolean {
  return process.env.VERCEL_ENV ? process.env.VERCEL_ENV === 'production' : process.env.NODE_ENV === 'production'
}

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
  if (!dbConfigured() || !isProductionTraffic()) return new NextResponse(null, { status: 204 })

  const userAgent = request.headers.get('user-agent') ?? ''
  if (BOT_UA_PATTERN.test(userAgent)) return new NextResponse(null, { status: 204 })

  const visitorId = request.cookies.get('byt_vid')?.value
  if (!visitorId) return new NextResponse(null, { status: 204 })

  let body: { type?: unknown; path?: unknown; referrer?: unknown; engagedSeconds?: unknown }
  try {
    body = await request.json()
  } catch {
    return new NextResponse(null, { status: 204 })
  }
  const path = typeof body.path === 'string' ? body.path.slice(0, 500) : null
  if (!path) return new NextResponse(null, { status: 204 })

  const eventType = body.type === 'engagement' || body.type === 'prediction_selected' ? body.type : 'page_view'

  let engagedSeconds: number | null = null
  if (eventType === 'engagement') {
    const raw = typeof body.engagedSeconds === 'number' ? body.engagedSeconds : null
    if (raw === null || !Number.isFinite(raw) || raw <= 0) return new NextResponse(null, { status: 204 })
    engagedSeconds = Math.min(Math.round(raw), MAX_ENGAGED_SECONDS)
  }

  const user = await getCurrentUser()
  const internalCookie = request.cookies.get(INTERNAL_TRAFFIC_COOKIE)?.value
  const isAdmin = isAdminEmail(user?.email)
  const isInternal = isInternalTraffic(internalCookie, user?.email)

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
      event_type: eventType,
      path,
      referrer_host: referrerHost,
      utm_source: attribution.source,
      utm_medium: attribution.medium,
      utm_campaign: attribution.campaign,
      device_type: deviceType(userAgent),
      country: request.headers.get('x-vercel-ip-country') ?? null,
      engaged_seconds: engagedSeconds,
      is_admin: isAdmin,
      is_internal: isInternal,
    })
  } catch {
    // best-effort — see top-of-file note
  }

  return new NextResponse(null, { status: 204 })
}
