'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { authConfigured, createSupabaseServerClient } from '@/lib/supabase/server'
import { getSupabase, dbConfigured } from '@/lib/supabase'
import { castVote } from '@/lib/predictions'
import { isValidUsername } from '@/lib/username'

const NOT_CONFIGURED_MESSAGE = "Accounts aren't set up on this deployment yet."

// Set by middleware.ts on first visit when a utm_* param is present; read
// once here and never written back, so the cookie still reflects this
// visitor's original first-touch source if they sign up again later.
function readAttribution(): { source: string | null; medium: string | null; campaign: string | null } {
  const raw = cookies().get('byt_attr')?.value
  if (!raw) return { source: null, medium: null, campaign: null }
  try {
    const parsed = JSON.parse(raw)
    return { source: parsed.source ?? null, medium: parsed.medium ?? null, campaign: parsed.campaign ?? null }
  } catch {
    return { source: null, medium: null, campaign: null }
  }
}

// A guest's provisional Yes/No/etc. selection is carried through the
// login/signup redirect as a "predictionId:optionId" query param + hidden
// form field (see components/predictions/VoteButtons.tsx), not written
// anywhere until the user is actually authenticated — it never counts
// toward community totals until then.
function parsePendingVote(raw: string | null): { predictionId: number; optionId: number } | null {
  if (!raw) return null
  const [p, o] = raw.split(':').map(Number)
  if (!Number.isFinite(p) || !Number.isFinite(o)) return null
  return { predictionId: p, optionId: o }
}

function safeReturnPath(raw: string | null): string {
  // Only ever redirect within this site — never trust an absolute/external
  // "return" value from a query param.
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw
  return '/'
}

async function applyPendingVote(formData: FormData, userId: string) {
  const vote = parsePendingVote(formData.get('vote') as string | null)
  if (!vote) return
  await castVote(vote.predictionId, vote.optionId, userId)
}

// Written here, server-side, at the exact moment the account row exists —
// not from the client beacon (components/AnalyticsBeacon.tsx), so this one
// conversion is captured even if the client never got to run JS (blocked,
// slow connection, etc.). Best-effort: a failure here must never stop a
// signup from completing.
async function recordSignupEvent(userId: string) {
  if (!dbConfigured()) return
  const visitorId = cookies().get('byt_vid')?.value
  if (!visitorId) return
  const attribution = readAttribution()
  try {
    const admin = getSupabase()
    await admin.from('analytics_events').insert({
      visitor_id: visitorId,
      user_id: userId,
      event_type: 'signup_completed',
      utm_source: attribution.source,
      utm_medium: attribution.medium,
      utm_campaign: attribution.campaign,
    })
  } catch {
    // best-effort — see comment above
  }
}

export async function login(formData: FormData) {
  if (!authConfigured()) redirect(`/login?error=${encodeURIComponent(NOT_CONFIGURED_MESSAGE)}`)

  const email = String(formData.get('email') || '')
  const password = String(formData.get('password') || '')
  const returnTo = safeReturnPath(formData.get('return') as string | null)
  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) redirect(`/login?error=${encodeURIComponent(error.message)}`)

  if (data.user) await applyPendingVote(formData, data.user.id)
  revalidatePath('/', 'layout')
  redirect(returnTo)
}

export async function signup(formData: FormData) {
  if (!authConfigured()) redirect(`/signup?error=${encodeURIComponent(NOT_CONFIGURED_MESSAGE)}`)

  const email = String(formData.get('email') || '')
  const password = String(formData.get('password') || '')
  const username = String(formData.get('username') || '').trim().toLowerCase()
  const returnTo = safeReturnPath(formData.get('return') as string | null)

  if (!isValidUsername(username)) {
    redirect(
      `/signup?error=${encodeURIComponent('Username must be 3-20 characters: lowercase letters, numbers, underscores.')}`
    )
  }

  if (dbConfigured()) {
    const admin = getSupabase()
    const { data: existing } = await admin.from('user_profiles').select('user_id').eq('username', username).maybeSingle()
    if (existing) redirect(`/signup?error=${encodeURIComponent('That username is taken.')}`)
  }

  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) redirect(`/signup?error=${encodeURIComponent(error.message)}`)
  if (!data.user) redirect(`/signup?error=${encodeURIComponent('Something went wrong creating your account.')}`)

  if (dbConfigured()) {
    const admin = getSupabase()
    const attribution = readAttribution()
    await admin.from('user_profiles').insert({
      user_id: data.user.id,
      username,
      signup_utm_source: attribution.source,
      signup_utm_medium: attribution.medium,
      signup_utm_campaign: attribution.campaign,
    })
  }
  await recordSignupEvent(data.user.id)

  revalidatePath('/', 'layout')
  // If the Supabase project requires email confirmation, signUp succeeds
  // but returns no active session yet — send them to check their inbox
  // instead of claiming they're logged in. A pending vote can't be written
  // until there's an active session, so carry it (and the return path)
  // forward into the check-email screen's own sign-in link — the existing
  // login() action already re-applies a `vote` form field once a session
  // exists (see above), so the pick is still honored on first sign-in
  // after confirming, not silently dropped.
  if (data.session) {
    await applyPendingVote(formData, data.user.id)
    redirect(returnTo === '/' ? '/?new_signup=1' : returnTo)
  }
  const checkEmailParams = new URLSearchParams({ check_email: '1' })
  const rawReturn = formData.get('return') as string | null
  const rawVote = formData.get('vote') as string | null
  if (rawReturn) checkEmailParams.set('return', rawReturn)
  if (rawVote) checkEmailParams.set('vote', rawVote)
  redirect(`/signup?${checkEmailParams.toString()}`)
}

export async function signOut() {
  if (!authConfigured()) redirect('/')
  const supabase = createSupabaseServerClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/')
}
