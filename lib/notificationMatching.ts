// Runs once, synchronously, right after a request is published (see
// createRequest in lib/cleaningRequests.ts) — finds every business whose
// categories + service radius match, notifies all of them in-app, and
// emails the ones currently instant-eligible. Businesses outside their
// trial and not on daily-digest-only fall back to the next digest cron
// (app/api/cron/notification-digest/route.ts) rather than missing out
// entirely.
import { getSupabase, dbConfigured } from './supabase'
import { distanceMiles } from './geo'
import type { CleaningRequest } from './cleaningRequests'
import { getCategoriesByIds } from './categories'
import { createNotification, getNotificationPreferences } from './notifications'
import { sendEmail } from './email'
import { SITE_NAME } from '../config/site'

const TRIAL_DAYS = 7

async function ensureTrialStarted(businessId: number): Promise<{ trialStartedAt: string }> {
  const supabase = getSupabase()
  const { data: existing } = await supabase.from('notification_trials').select('*').eq('business_id', businessId).maybeSingle()

  if (existing?.trial_started_at) {
    await supabase.from('notification_trials').update({ first_opportunity_matched_at: new Date().toISOString() }).eq('business_id', businessId)
    return { trialStartedAt: existing.trial_started_at }
  }

  const now = new Date().toISOString()
  await supabase.from('notification_trials').upsert(
    { business_id: businessId, trial_started_at: now, first_opportunity_matched_at: now },
    { onConflict: 'business_id' }
  )
  return { trialStartedAt: now }
}

function isWithinTrial(trialStartedAt: string): boolean {
  const elapsedMs = Date.now() - new Date(trialStartedAt).getTime()
  return elapsedMs < TRIAL_DAYS * 24 * 60 * 60 * 1000
}

// Exported so the digest cron (app/api/cron/notification-digest) can skip
// anyone who already gets a real-time email per match, instead of
// double-emailing them.
export async function isInstantEligible(businessId: number, digestFrequency: 'instant' | 'daily'): Promise<boolean> {
  if (digestFrequency === 'instant') return true
  if (!dbConfigured()) return false
  const supabase = getSupabase()
  const { data } = await supabase.from('notification_trials').select('trial_started_at').eq('business_id', businessId).maybeSingle()
  return !!data?.trial_started_at && isWithinTrial(data.trial_started_at)
}

export interface TrialStatus {
  trialStartedAt: string | null
  daysRemaining: number
  active: boolean
}

// For the business dashboard — shows where a business stands on its
// instant-notification trial without duplicating the matching logic above.
export async function getTrialStatus(businessId: number): Promise<TrialStatus> {
  if (!dbConfigured()) return { trialStartedAt: null, daysRemaining: 0, active: false }
  const supabase = getSupabase()
  const { data } = await supabase.from('notification_trials').select('trial_started_at').eq('business_id', businessId).maybeSingle()
  if (!data?.trial_started_at) return { trialStartedAt: null, daysRemaining: TRIAL_DAYS, active: false }

  const elapsedDays = (Date.now() - new Date(data.trial_started_at).getTime()) / (24 * 60 * 60 * 1000)
  const daysRemaining = Math.max(0, Math.ceil(TRIAL_DAYS - elapsedDays))
  return { trialStartedAt: data.trial_started_at, daysRemaining, active: daysRemaining > 0 }
}

export async function matchRequestToBusinesses(request: CleaningRequest): Promise<void> {
  if (!dbConfigured() || request.lat == null || request.lng == null) return
  const supabase = getSupabase()

  const { data: candidates } = await supabase
    .from('business_profiles')
    .select('id, user_id, business_name, zip, lat, lng, service_radius_miles, category_ids')
    .contains('category_ids', [request.categoryId])

  if (!candidates || candidates.length === 0) return

  const category = (await getCategoriesByIds([request.categoryId])).get(request.categoryId)
  const matched = candidates.filter((b) => {
    if (b.lat == null || b.lng == null) return false
    return distanceMiles(request.lat!, request.lng!, b.lat, b.lng) <= b.service_radius_miles
  })

  for (const business of matched) {
    const { trialStartedAt } = await ensureTrialStarted(business.id)

    await createNotification({
      userId: business.user_id,
      type: 'opportunity_match',
      title: `New ${category?.name ?? 'cleaning'} request near you`,
      body: `A customer in ${request.zip} is looking for ${category?.name ?? 'cleaning'} help.`,
      link: '/opportunities',
    })

    const prefs = await getNotificationPreferences(business.user_id)
    if (prefs.unsubscribedAt || !prefs.emailEnabled) continue

    const instantEligible = isWithinTrial(trialStartedAt) || prefs.digestFrequency === 'instant'
    if (!instantEligible) continue

    const { data: authUser } = await supabase.auth.admin.getUserById(business.user_id)
    const email = authUser?.user?.email
    if (!email) continue

    await sendEmail(
      email,
      `New ${category?.name ?? 'cleaning'} request near you`,
      `A customer in ${request.zip} just posted a request for ${category?.name ?? 'cleaning'}.\n\nView it: ${process.env.NEXT_PUBLIC_SITE_URL ?? ''}/opportunities\n\n${SITE_NAME}`
    )
  }
}
