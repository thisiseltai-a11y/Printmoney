'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getCurrentUser } from '@/lib/supabase/server'
import { getSupabase, dbConfigured } from '@/lib/supabase'
import { isValidUsername } from '@/lib/username'
import { updateNotificationPreferences, unsubscribeFromEmail } from '@/lib/notifications'
import { unblockUser } from '@/lib/trustSafety'

// Repairs the gap where an account has no `user_profiles` row (signup
// ran before that table existed, or its insert failed silently) — the
// normal signup path writes this once; this is the self-serve fix for
// accounts that slipped through before, and lets anyone change their
// username later too.
export async function setUsername(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const username = String(formData.get('username') || '').trim().toLowerCase()
  if (!isValidUsername(username)) {
    redirect(`/account?error=${encodeURIComponent('Username must be 3-20 characters: lowercase letters, numbers, underscores.')}`)
  }

  if (!dbConfigured()) redirect('/account')
  const admin = getSupabase()

  const { data: existing } = await admin
    .from('user_profiles')
    .select('user_id')
    .eq('username', username)
    .maybeSingle()
  if (existing && existing.user_id !== user.id) {
    redirect(`/account?error=${encodeURIComponent('That username is taken.')}`)
  }

  await admin.from('user_profiles').upsert({ user_id: user.id, username }, { onConflict: 'user_id' })

  revalidatePath('/', 'layout')
  redirect('/account?username_updated=1')
}

export async function updateNotificationSettings(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const digestFrequency = formData.get('digestFrequency') === 'instant' ? 'instant' : 'daily'
  const emailEnabled = formData.get('emailEnabled') === 'on'
  await updateNotificationPreferences(user.id, { digestFrequency, emailEnabled })

  revalidatePath('/account')
  redirect('/account?notifications_updated=1')
}

export async function unsubscribeFromAllEmail() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  await unsubscribeFromEmail(user.id)
  revalidatePath('/account')
  redirect('/account?notifications_updated=1')
}

export async function unblockUserAction(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const otherUserId = String(formData.get('userId') || '')
  if (otherUserId) await unblockUser(user.id, otherUserId)
  revalidatePath('/account')
}
