'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentUser } from '@/lib/supabase/server'
import { getProfileByUsername } from '@/lib/userProfiles'
import { followUser, unfollowUser, isFollowing } from '@/lib/following'

export async function toggleFollow(username: string): Promise<{ ok: true; following: boolean } | { ok: false }> {
  const user = await getCurrentUser()
  if (!user) return { ok: false }

  const profile = await getProfileByUsername(username)
  if (!profile || profile.userId === user.id) return { ok: false }

  const alreadyFollowing = await isFollowing(user.id, profile.userId)
  if (alreadyFollowing) {
    await unfollowUser(user.id, profile.userId)
    revalidatePath(`/u/${username}`)
    return { ok: true, following: false }
  }
  await followUser(user.id, profile.userId)
  revalidatePath(`/u/${username}`)
  return { ok: true, following: true }
}
