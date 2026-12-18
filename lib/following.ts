// Following — a lightweight, one-directional relationship between two
// users. No activity feed built on top of it yet (that's a later phase);
// right now it's just "who am I keeping an eye on" (lib/following.ts +
// app/following/page.tsx) and the Follow button on a public profile.
import { getSupabase, dbConfigured } from './supabase'
import { getUsernamesByIds } from './userProfiles'

export async function isFollowing(followerId: string, followeeId: string): Promise<boolean> {
  if (!dbConfigured()) return false
  const supabase = getSupabase()
  const { data } = await supabase
    .from('followers')
    .select('id')
    .eq('follower_id', followerId)
    .eq('followee_id', followeeId)
    .maybeSingle()
  return !!data
}

export async function followUser(followerId: string, followeeId: string): Promise<void> {
  if (!dbConfigured() || followerId === followeeId) return
  const supabase = getSupabase()
  await supabase
    .from('followers')
    .upsert({ follower_id: followerId, followee_id: followeeId }, { onConflict: 'follower_id,followee_id' })
}

export async function unfollowUser(followerId: string, followeeId: string): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('followers').delete().eq('follower_id', followerId).eq('followee_id', followeeId)
}

export interface FollowingRow {
  userId: string
  username: string
}

export async function getFollowing(userId: string): Promise<FollowingRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('followers').select('followee_id').eq('follower_id', userId)
  const followeeIds = (data ?? []).map((r) => r.followee_id)
  if (followeeIds.length === 0) return []
  const usernames = await getUsernamesByIds(followeeIds)
  return followeeIds.map((id) => ({ userId: id, username: usernames.get(id) ?? 'Fan' }))
}
