// Discussion rooms + messages. Reads/writes go through the service-role
// client (like every other table in this app) so write-path validation
// (rate limiting, blocks/mutes) can't be bypassed; the realtime *read*
// subscription in components/chat/ChatRoom.tsx uses the anon-key browser
// client directly against `chat_messages`, which is why that table (and only
// that table) has a public SELECT policy in supabase/schema.sql.
import { getSupabase, dbConfigured } from './supabase'
import { getUsernamesByIds } from './userProfiles'

export type DiscussionSubjectType = 'match' | 'prediction'

// Idempotent — a room is created the first time anyone opens a match's or
// prediction's Chat tab, not pre-created for every fixture (per "don't
// spread a small community across hundreds of empty rooms").
export async function ensureDiscussionRoom(subjectType: DiscussionSubjectType, subjectId: string | number): Promise<number | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const id = String(subjectId)

  const { data: existing } = await supabase
    .from('discussion_rooms')
    .select('id')
    .eq('subject_type', subjectType)
    .eq('subject_id', id)
    .maybeSingle()
  if (existing) return existing.id

  const { data: inserted } = await supabase
    .from('discussion_rooms')
    .insert({ subject_type: subjectType, subject_id: id })
    .select('id')
    .single()
  return inserted?.id ?? null
}

export interface ChatMessage {
  id: number
  userId: string
  username: string
  body: string
  createdAt: string
}

export async function getRoomMessages(roomId: number, limit = 50): Promise<ChatMessage[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase
    .from('chat_messages')
    .select('id, user_id, body, created_at')
    .eq('room_id', roomId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit)

  const rows = (data ?? []).slice().reverse() // oldest first for display
  const usernames = await getUsernamesByIds(rows.map((r) => r.user_id))
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    username: usernames.get(r.user_id) ?? 'Fan',
    body: r.body,
    createdAt: r.created_at,
  }))
}

export type PostMessageResult =
  | { ok: true }
  | { ok: false; reason: 'not_authenticated' | 'empty' | 'too_long' | 'rate_limited' }

const MAX_MESSAGE_LENGTH = 500
const MIN_SECONDS_BETWEEN_MESSAGES = 3

export async function postMessage(roomId: number, userId: string, body: string): Promise<PostMessageResult> {
  if (!dbConfigured()) return { ok: false, reason: 'empty' }
  const trimmed = body.trim()
  if (!trimmed) return { ok: false, reason: 'empty' }
  if (trimmed.length > MAX_MESSAGE_LENGTH) return { ok: false, reason: 'too_long' }

  const supabase = getSupabase()

  // Minimal spam guard: reject if this user's last message in this room
  // was within the cooldown window. A real moderation pipeline (reports,
  // mutes/blocks enforcement) is schema-ready but not wired into this path
  // yet — see supabase/schema.sql's reports/user_blocks/user_mutes tables.
  const { data: last } = await supabase
    .from('chat_messages')
    .select('created_at')
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (last && Date.now() - new Date(last.created_at).getTime() < MIN_SECONDS_BETWEEN_MESSAGES * 1000) {
    return { ok: false, reason: 'rate_limited' }
  }

  await supabase.from('chat_messages').insert({ room_id: roomId, user_id: userId, body: trimmed })
  return { ok: true }
}

export interface ActiveRoom {
  subjectType: DiscussionSubjectType
  subjectId: string
  messageCount: number
  lastMessageAt: string
}

// For the Community index — real rooms with real activity only, never a
// fabricated list of "trending" discussions.
export async function getActiveRooms(limit = 10): Promise<ActiveRoom[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data: rooms } = await supabase.from('discussion_rooms').select('id, subject_type, subject_id')
  if (!rooms || rooms.length === 0) return []

  const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString()
  const { data: messages } = await supabase
    .from('chat_messages')
    .select('room_id, created_at')
    .is('deleted_at', null)
    .gte('created_at', twoWeeksAgo)
  const stats = new Map<number, { count: number; last: string }>()
  for (const m of messages ?? []) {
    const existing = stats.get(m.room_id)
    if (!existing) stats.set(m.room_id, { count: 1, last: m.created_at })
    else {
      existing.count++
      if (m.created_at > existing.last) existing.last = m.created_at
    }
  }

  return rooms
    .map((r) => ({ room: r, stat: stats.get(r.id) }))
    .filter((r): r is { room: typeof rooms[number]; stat: { count: number; last: string } } => !!r.stat)
    .sort((a, b) => new Date(b.stat.last).getTime() - new Date(a.stat.last).getTime())
    .slice(0, limit)
    .map((r) => ({
      subjectType: r.room.subject_type,
      subjectId: r.room.subject_id,
      messageCount: r.stat.count,
      lastMessageAt: r.stat.last,
    }))
}
