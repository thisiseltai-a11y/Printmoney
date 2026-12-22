'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { authConfigured, createSupabaseServerClient } from '@/lib/supabase/server'
import { getSupabase, dbConfigured } from '@/lib/supabase'
import { isValidUsername } from '@/lib/username'
import { SITE_URL } from '@/config/site'
import { isAdminEmail, isInternalTraffic, INTERNAL_TRAFFIC_COOKIE } from '@/lib/admin'

function isProductionTraffic(): boolean {
  return process.env.VERCEL_ENV ? process.env.VERCEL_ENV === 'production' : process.env.NODE_ENV === 'production'
}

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

function safeReturnPath(raw: string | null): string {
  // Only ever redirect within this site — never trust an absolute/external
  // "return" value from a query param.
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw
  return '/'
}

// Written here, server-side, at the exact moment the account row exists —
// not from the client beacon (components/AnalyticsBeacon.tsx), so this one
// conversion is captured even if the client never got to run JS (blocked,
// slow connection, etc.). Best-effort: a failure here must never stop a
// signup from completing.
async function recordSignupEvent(userId: string, email: string | null) {
  if (!dbConfigured() || !isProductionTraffic()) return
  const visitorId = cookies().get('byt_vid')?.value
  if (!visitorId) return
  const attribution = readAttribution()
  const internalCookie = cookies().get(INTERNAL_TRAFFIC_COOKIE)?.value
  try {
    const admin = getSupabase()
    await admin.from('analytics_events').insert({
      visitor_id: visitorId,
      user_id: userId,
      event_type: 'signup_completed',
      utm_source: attribution.source,
      utm_medium: attribution.medium,
      utm_campaign: attribution.campaign,
      is_admin: isAdminEmail(email),
      is_internal: isInternalTraffic(internalCookie, email),
    })
  } catch {
    // best-effort — see comment above
  }
}

// Shared by signup() and completeProfile() below — both insert the exact
// same row shape once a username is known, just reached via two different
// paths (password signup vs. finishing a Google sign-in).
async function insertUserProfile(userId: string, username: string, avatarUrl: string | null, email: string | null) {
  const admin = getSupabase()
  const attribution = readAttribution()
  await admin.from('user_profiles').insert({
    user_id: userId,
    username,
    avatar_url: avatarUrl,
    signup_utm_source: attribution.source,
    signup_utm_medium: attribution.medium,
    signup_utm_campaign: attribution.campaign,
  })
  await markInternalIfNeeded(userId, email)
}

// Tags the account in internal_users the moment it's created, if it was
// created under the internal-traffic cookie or with an admin email — so
// every admin funnel number (lib/adminMarketplace.ts) can exclude test
// activity by this user from here on, with no per-table schema change.
// Best-effort: never blocks a real signup.
async function markInternalIfNeeded(userId: string, email: string | null) {
  const internalCookie = cookies().get(INTERNAL_TRAFFIC_COOKIE)?.value
  if (!isInternalTraffic(internalCookie, email)) return
  try {
    const admin = getSupabase()
    await admin.from('internal_users').upsert({ user_id: userId }, { onConflict: 'user_id' })
  } catch {
    // best-effort — see comment above
  }
}

async function usernameTaken(username: string): Promise<boolean> {
  if (!dbConfigured()) return false
  const admin = getSupabase()
  const { data: existing } = await admin.from('user_profiles').select('user_id').eq('username', username).maybeSingle()
  return !!existing
}

export async function signInWithGoogle(formData: FormData) {
  if (!authConfigured()) redirect(`/login?error=${encodeURIComponent(NOT_CONFIGURED_MESSAGE)}`)

  const returnTo = safeReturnPath(formData.get('return') as string | null)

  // /auth/callback decides new-vs-existing user and carries the return
  // path the rest of the way (see app/auth/callback/route.ts).
  const callbackParams = new URLSearchParams()
  if (returnTo !== '/') callbackParams.set('return', returnTo)
  const base = process.env.NEXT_PUBLIC_BASE_URL || SITE_URL
  const redirectTo = `${base}/auth/callback${callbackParams.toString() ? `?${callbackParams}` : ''}`

  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  })
  if (error || !data.url) {
    redirect(`/login?error=${encodeURIComponent(error?.message || 'Could not start Google sign-in.')}`)
  }
  redirect(data.url)
}

// Finishes a Google sign-in for a brand-new user — Google doesn't let us
// collect a username before the account exists (unlike the password flow),
// so /auth/callback sends first-time OAuth users here once their Supabase
// Auth account is already created but has no user_profiles row yet.
export async function completeProfile(formData: FormData) {
  if (!authConfigured()) redirect('/login')

  const supabase = createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const username = String(formData.get('username') || '').trim().toLowerCase()
  const returnTo = safeReturnPath(formData.get('return') as string | null)

  if (!isValidUsername(username)) {
    redirect(
      `/signup/complete?error=${encodeURIComponent('Username must be 3-20 characters: lowercase letters, numbers, underscores.')}&return=${encodeURIComponent(returnTo)}`
    )
  }
  if (await usernameTaken(username)) {
    redirect(`/signup/complete?error=${encodeURIComponent('That username is taken.')}&return=${encodeURIComponent(returnTo)}`)
  }

  if (dbConfigured()) {
    const avatarUrl = (user.user_metadata?.avatar_url as string | undefined) || null
    await insertUserProfile(user.id, username, avatarUrl, user.email ?? null)
    await recordSignupEvent(user.id, user.email ?? null)
  }

  revalidatePath('/', 'layout')
  // A generic signup (no specific destination requested) goes to /welcome
  // to pick a role first, instead of straight to '/' — same ?new_signup=1
  // param either way, since that's what fires the one-time ad-conversion
  // event (components/ConversionTracker.tsx, mounted globally in
  // app/layout.tsx) regardless of which page carries it.
  redirect(returnTo === '/' ? '/welcome?new_signup=1' : returnTo)
}

export async function login(formData: FormData) {
  if (!authConfigured()) redirect(`/login?error=${encodeURIComponent(NOT_CONFIGURED_MESSAGE)}`)

  const email = String(formData.get('email') || '')
  const password = String(formData.get('password') || '')
  const returnTo = safeReturnPath(formData.get('return') as string | null)
  const supabase = createSupabaseServerClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) redirect(`/login?error=${encodeURIComponent(error.message)}`)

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

  if (await usernameTaken(username)) {
    redirect(`/signup?error=${encodeURIComponent('That username is taken.')}`)
  }

  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) redirect(`/signup?error=${encodeURIComponent(error.message)}`)
  if (!data.user) redirect(`/signup?error=${encodeURIComponent('Something went wrong creating your account.')}`)
  // Supabase deliberately returns a look-alike "success" here (session null,
  // identities empty) instead of a clear error when the email is already
  // registered — a deliberate anti-enumeration measure, not a bug — so this
  // is the only way to detect it. Covers both "already has a password
  // account" and "already signed up via Google" with the same email.
  if (data.user.identities && data.user.identities.length === 0) {
    redirect(
      `/signup?error=${encodeURIComponent('An account with this email already exists. Try signing in instead — use Continue with Google if that\u2019s how you originally signed up.')}`
    )
  }

  if (dbConfigured()) {
    await insertUserProfile(data.user.id, username, null, data.user.email ?? null)
  }
  await recordSignupEvent(data.user.id, data.user.email ?? null)

  revalidatePath('/', 'layout')
  // If the Supabase project requires email confirmation, signUp succeeds
  // but returns no active session yet — send them to check their inbox
  // instead of claiming they're logged in. A guest's in-progress request
  // draft lives in localStorage (app/post-request), not a server redirect
  // param, so it survives this detour with no extra plumbing here.
  if (data.session) {
    redirect(returnTo === '/' ? '/welcome' : returnTo)
  }
  const checkEmailParams = new URLSearchParams({ check_email: '1' })
  const rawReturn = formData.get('return') as string | null
  if (rawReturn) checkEmailParams.set('return', rawReturn)
  redirect(`/signup?${checkEmailParams.toString()}`)
}

export async function signOut() {
  if (!authConfigured()) redirect('/')
  const supabase = createSupabaseServerClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/')
}
