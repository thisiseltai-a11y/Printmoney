import { NextRequest, NextResponse } from 'next/server'
import { getSupabase, dbConfigured } from '@/lib/supabase'
import { getNotificationPreferences } from '@/lib/notifications'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { isInstantEligible } from '@/lib/notificationMatching'
import { sendEmail } from '@/lib/email'
import { SITE_NAME } from '@/config/site'

export const dynamic = 'force-dynamic'

// Runs once daily. Emails anyone with unread opportunity-match
// notifications from the last day who ISN'T currently instant-eligible
// (those already got a real-time email the moment each match happened —
// see lib/notificationMatching.ts) and hasn't opted out. There's no
// per-notification "already digested" flag, so this is meant to run at
// most once a day — see vercel.json's schedule — not to be fired twice
// in the same window.
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!dbConfigured()) return NextResponse.json({ error: 'Supabase not configured' }, { status: 503 })

  const supabase = getSupabase()
  const since = new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString()

  const { data: rows } = await supabase
    .from('marketplace_notifications')
    .select('user_id')
    .is('read_at', null)
    .eq('type', 'opportunity_match')
    .gte('created_at', since)

  const userIds = Array.from(new Set((rows ?? []).map((r) => r.user_id)))
  let sent = 0

  for (const userId of userIds) {
    const prefs = await getNotificationPreferences(userId)
    if (prefs.unsubscribedAt || !prefs.emailEnabled) continue

    const business = await getBusinessProfileByUserId(userId)
    if (!business) continue
    if (await isInstantEligible(business.id, prefs.digestFrequency)) continue

    const { count } = await supabase
      .from('marketplace_notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .is('read_at', null)
      .eq('type', 'opportunity_match')
      .gte('created_at', since)

    const { data: authUser } = await supabase.auth.admin.getUserById(userId)
    const email = authUser?.user?.email
    if (!email || !count) continue

    await sendEmail(
      email,
      `${count} new opportunit${count === 1 ? 'y' : 'ies'} waiting for you`,
      `You have ${count} new customer request${count === 1 ? '' : 's'} matching your services.\n\nView them: ${process.env.NEXT_PUBLIC_SITE_URL ?? ''}/opportunities\n\n${SITE_NAME}`
    )
    sent++
  }

  return NextResponse.json({ ok: true, candidates: userIds.length, sent })
}
