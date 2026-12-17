'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { authConfigured, createSupabaseServerClient } from '@/lib/supabase/server'
import { getSupabase, dbConfigured } from '@/lib/supabase'
import { castVote } from '@/lib/predictions'

const NOT_CONFIGURED_MESSAGE = "Accounts aren't set up on this deployment yet."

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

function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(username)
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
    await admin.from('user_profiles').insert({ user_id: data.user.id, username })
  }

  revalidatePath('/', 'layout')
  // If the Supabase project requires email confirmation, signUp succeeds
  // but returns no active session yet — send them to check their inbox
  // instead of claiming they're logged in. A pending vote can only be
  // written once there's an active session, so it isn't preserved across
  // an email-confirmation step — a known, honest limitation rather than a
  // guess at how confirmation redirects back into this app.
  if (data.session) {
    await applyPendingVote(formData, data.user.id)
    redirect(returnTo === '/' ? '/?new_signup=1' : returnTo)
  }
  redirect('/signup?check_email=1')
}

export async function signOut() {
  if (!authConfigured()) redirect('/')
  const supabase = createSupabaseServerClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/')
}
