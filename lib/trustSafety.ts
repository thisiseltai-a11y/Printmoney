// Thin wrapper over the reports/user_blocks tables (schema already shared
// with the rest of this app, unchanged) — wired into the messaging UI per
// the pivot brief's trust/safety requirement.
import { getSupabase, dbConfigured } from './supabase'

export async function isBlocked(userId: string, otherUserId: string): Promise<boolean> {
  if (!dbConfigured()) return false
  const supabase = getSupabase()
  const { data } = await supabase
    .from('user_blocks')
    .select('id')
    .or(`and(user_id.eq.${userId},blocked_user_id.eq.${otherUserId}),and(user_id.eq.${otherUserId},blocked_user_id.eq.${userId})`)
    .limit(1)
  return (data?.length ?? 0) > 0
}

export async function hasBlocked(userId: string, otherUserId: string): Promise<boolean> {
  if (!dbConfigured()) return false
  const supabase = getSupabase()
  const { data } = await supabase.from('user_blocks').select('id').eq('user_id', userId).eq('blocked_user_id', otherUserId).maybeSingle()
  return !!data
}

export async function blockUser(userId: string, otherUserId: string): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('user_blocks').upsert({ user_id: userId, blocked_user_id: otherUserId }, { onConflict: 'user_id,blocked_user_id' })
}

export async function unblockUser(userId: string, otherUserId: string): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('user_blocks').delete().eq('user_id', userId).eq('blocked_user_id', otherUserId)
}

export async function listBlockedUserIds(userId: string): Promise<string[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('user_blocks').select('blocked_user_id').eq('user_id', userId)
  return (data ?? []).map((r) => r.blocked_user_id)
}

export async function createReport(reporterId: string, targetType: 'message' | 'user', targetId: string, reason: string): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('reports').insert({ reporter_id: reporterId, target_type: targetType, target_id: targetId, reason: reason.trim().slice(0, 500) })
}
