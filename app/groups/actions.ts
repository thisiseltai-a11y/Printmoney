'use server'

import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { createGroup, joinGroup } from '@/lib/groups'

export async function createGroupAction(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/groups')

  const name = String(formData.get('name') || '')
  const result = await createGroup(name, user.id)
  if (!result.ok) {
    const message = result.reason === 'invalid_name' ? 'Group name must be 3-40 characters.' : 'Something went wrong — try again.'
    redirect(`/groups?error=${encodeURIComponent(message)}`)
  }
  redirect(`/groups/${result.groupId}`)
}

export async function joinGroupAction(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/groups')

  const code = String(formData.get('invite_code') || '')
  const result = await joinGroup(code, user.id)
  if (!result.ok) {
    const message = result.reason === 'not_found' ? 'Invalid invite code.' : "You're already in this group."
    redirect(`/groups?error=${encodeURIComponent(message)}`)
  }
  redirect(`/groups/${result.groupId}`)
}
