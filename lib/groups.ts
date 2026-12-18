// Private friend groups — create/join by invite code, scoped leaderboard.
// Writes go through the service-role client (same pattern as every other
// table here) so membership/ownership checks can't be bypassed from the
// client.
import { getSupabase, dbConfigured } from './supabase'
import { getUsernamesByIds } from './userProfiles'

export interface Group {
  id: number
  name: string
  inviteCode: string
  createdBy: string | null
  createdAt: string
}

const INVITE_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O/1/I — easier to type/read

function generateInviteCode(): string {
  let code = ''
  for (let i = 0; i < 6; i++) code += INVITE_CODE_CHARS[Math.floor(Math.random() * INVITE_CODE_CHARS.length)]
  return code
}

export type CreateGroupResult = { ok: true; groupId: number } | { ok: false; reason: 'invalid_name' | 'failed' }

export async function createGroup(name: string, userId: string): Promise<CreateGroupResult> {
  const trimmed = name.trim()
  if (trimmed.length < 3 || trimmed.length > 40) return { ok: false, reason: 'invalid_name' }
  if (!dbConfigured()) return { ok: false, reason: 'failed' }
  const supabase = getSupabase()

  // Retry on the rare invite-code collision (unique constraint) instead of
  // failing the whole create for a 1-in-32^6 chance.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await supabase
      .from('groups')
      .insert({ name: trimmed, invite_code: generateInviteCode(), created_by: userId })
      .select('id')
      .single()
    if (!error && data) {
      await supabase.from('group_members').insert({ group_id: data.id, user_id: userId })
      return { ok: true, groupId: data.id }
    }
  }
  return { ok: false, reason: 'failed' }
}

export type JoinGroupResult = { ok: true; groupId: number } | { ok: false; reason: 'not_found' | 'already_member' }

export async function joinGroup(inviteCode: string, userId: string): Promise<JoinGroupResult> {
  if (!dbConfigured()) return { ok: false, reason: 'not_found' }
  const supabase = getSupabase()
  const { data: group } = await supabase
    .from('groups')
    .select('id')
    .eq('invite_code', inviteCode.trim().toUpperCase())
    .maybeSingle()
  if (!group) return { ok: false, reason: 'not_found' }

  const { data: existing } = await supabase
    .from('group_members')
    .select('id')
    .eq('group_id', group.id)
    .eq('user_id', userId)
    .maybeSingle()
  if (existing) return { ok: false, reason: 'already_member' }

  await supabase.from('group_members').insert({ group_id: group.id, user_id: userId })
  return { ok: true, groupId: group.id }
}

export interface MyGroupRow {
  id: number
  name: string
  memberCount: number
}

export async function getMyGroups(userId: string): Promise<MyGroupRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data: memberships } = await supabase.from('group_members').select('group_id').eq('user_id', userId)
  const groupIds = (memberships ?? []).map((m) => m.group_id)
  if (groupIds.length === 0) return []

  const [{ data: groups }, { data: allMembers }] = await Promise.all([
    supabase.from('groups').select('id, name').in('id', groupIds),
    supabase.from('group_members').select('group_id').in('group_id', groupIds),
  ])
  const counts = new Map<number, number>()
  for (const m of allMembers ?? []) counts.set(m.group_id, (counts.get(m.group_id) ?? 0) + 1)

  return (groups ?? []).map((g) => ({ id: g.id, name: g.name, memberCount: counts.get(g.id) ?? 0 }))
}

export async function getGroup(groupId: number): Promise<Group | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('groups').select('*').eq('id', groupId).maybeSingle()
  if (!data) return null
  return { id: data.id, name: data.name, inviteCode: data.invite_code, createdBy: data.created_by, createdAt: data.created_at }
}

export async function isGroupMember(groupId: number, userId: string): Promise<boolean> {
  if (!dbConfigured()) return false
  const supabase = getSupabase()
  const { data } = await supabase
    .from('group_members')
    .select('id')
    .eq('group_id', groupId)
    .eq('user_id', userId)
    .maybeSingle()
  return !!data
}

export interface GroupLeaderboardRow {
  userId: string
  username: string
  resolved: number
  correct: number
  accuracyPct: number | null // null until this member has a resolved prediction
}

// Every member is shown, even with zero resolved predictions — a private
// group of a few friends shouldn't look empty just because nobody's hit
// the public leaderboard's eligibility threshold yet.
export async function getGroupLeaderboard(groupId: number): Promise<GroupLeaderboardRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data: members } = await supabase.from('group_members').select('user_id').eq('group_id', groupId)
  const memberIds = (members ?? []).map((m) => m.user_id)
  if (memberIds.length === 0) return []

  const [usernames, { data: votes }] = await Promise.all([
    getUsernamesByIds(memberIds),
    supabase
      .from('prediction_votes')
      .select('user_id, option_id, predictions!inner(status, resolved_option_id)')
      .in('user_id', memberIds)
      .eq('predictions.status', 'resolved'),
  ])

  type Row = { user_id: string; option_id: number; predictions: { resolved_option_id: number | null } }
  const byUser = new Map<string, { resolved: number; correct: number }>()
  for (const row of (votes ?? []) as unknown as Row[]) {
    const entry = byUser.get(row.user_id) ?? { resolved: 0, correct: 0 }
    entry.resolved++
    if (row.option_id === row.predictions.resolved_option_id) entry.correct++
    byUser.set(row.user_id, entry)
  }

  return memberIds
    .map((userId) => {
      const stats = byUser.get(userId) ?? { resolved: 0, correct: 0 }
      return {
        userId,
        username: usernames.get(userId) ?? 'Fan',
        resolved: stats.resolved,
        correct: stats.correct,
        accuracyPct: stats.resolved > 0 ? Math.round((stats.correct / stats.resolved) * 100) : null,
      }
    })
    .sort((a, b) => (b.accuracyPct ?? -1) - (a.accuracyPct ?? -1) || b.resolved - a.resolved)
}
