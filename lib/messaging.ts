// Conversations + messages. A conversation is the allowance unit (one row
// per unique request+business pair), never a message. All writes go
// through the service-role client so the allowance check below can never
// be bypassed by a direct client insert — see marketplace_schema.sql's
// comment on the `messages` table for why its RLS only has a SELECT
// policy (for Realtime reads), no INSERT policy.
import { getSupabase, dbConfigured } from './supabase'
import { getMonetizationMode } from './platformSettings'
import { getEffectivePlan } from './subscriptions'
import { isBlocked } from './trustSafety'
import { getRequestById } from './cleaningRequests'

export interface Conversation {
  id: number
  requestId: number
  consumerId: string
  businessId: number
  initiatedBy: 'business' | 'consumer'
  unlockedAt: string | null
  customerAcquiredAt: string | null
  createdAt: string
}

function mapConversation(row: {
  id: number
  request_id: number
  consumer_id: string
  business_id: number
  initiated_by: 'business' | 'consumer'
  unlocked_at: string | null
  customer_acquired_at: string | null
  created_at: string
}): Conversation {
  return {
    id: row.id,
    requestId: row.request_id,
    consumerId: row.consumer_id,
    businessId: row.business_id,
    initiatedBy: row.initiated_by,
    unlockedAt: row.unlocked_at,
    customerAcquiredAt: row.customer_acquired_at,
    createdAt: row.created_at,
  }
}

export interface Message {
  id: number
  conversationId: number
  senderId: string
  body: string
  createdAt: string
  readAt: string | null
}

function mapMessage(row: { id: number; conversation_id: number; sender_id: string; body: string; created_at: string; read_at: string | null }): Message {
  return { id: row.id, conversationId: row.conversation_id, senderId: row.sender_id, body: row.body, createdAt: row.created_at, readAt: row.read_at }
}

export class MessagingError extends Error {}
export class AllowanceExceededError extends MessagingError {}

function currentMonthKey(): string {
  const now = new Date()
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
}

async function consumesAllowance(initiatedBy: 'business' | 'consumer'): Promise<boolean> {
  const mode = await getMonetizationMode()
  if (mode === 'B') return true
  return initiatedBy === 'business'
}

// Atomically checks + increments the business's monthly usage via the
// consume_conversation_allowance Postgres function (marketplace_schema.sql)
// — a single UPDATE with a WHERE guard, so two simultaneous callers for the
// same business+month genuinely can't both get through at the limit (the
// second's UPDATE blocks on the row lock until the first commits, then
// re-reads the already-incremented count).
async function tryConsumeAllowance(businessId: number): Promise<boolean> {
  const supabase = getSupabase()
  const { plan } = await getEffectivePlan(businessId)
  const month = currentMonthKey()

  const { data, error } = await supabase.rpc('consume_conversation_allowance', {
    p_business_id: businessId,
    p_month: month,
    p_limit: plan.monthlyConversationAllowance,
  })
  if (error) throw new MessagingError(error.message)
  return data === true
}

export async function getConversation(requestId: number, businessId: number): Promise<Conversation | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('conversations').select('*').eq('request_id', requestId).eq('business_id', businessId).maybeSingle()
  return data ? mapConversation(data) : null
}

export async function getConversationById(id: number): Promise<Conversation | null> {
  if (!dbConfigured()) return null
  const supabase = getSupabase()
  const { data } = await supabase.from('conversations').select('*').eq('id', id).maybeSingle()
  return data ? mapConversation(data) : null
}

// Finds or creates the conversation for this (request, business) pair.
// `initiatedBy` only matters the first time — it decides, per the
// platform's monetization mode, whether starting it costs the business an
// allowance unit. Throws AllowanceExceededError (never silently skips the
// check) when the business is out of allowance and this would be a
// chargeable new conversation.
export async function getOrCreateConversation(
  requestId: number,
  consumerId: string,
  businessId: number,
  initiatedBy: 'business' | 'consumer'
): Promise<Conversation> {
  if (!dbConfigured()) throw new MessagingError('Marketplace database is not configured.')
  const existing = await getConversation(requestId, businessId)
  if (existing) return existing

  // Only gates brand-new conversations — an existing one (above) stays
  // reachable even after the request closes/expires, so a business never
  // loses access to a conversation it already paid an allowance unit for.
  const request = await getRequestById(requestId)
  if (!request || (request.status !== 'active' && request.status !== 'pending_reconfirmation')) {
    throw new MessagingError('This request is no longer accepting new messages.')
  }

  const supabase = getSupabase()
  const { data: businessRow } = await supabase.from('business_profiles').select('user_id').eq('id', businessId).maybeSingle()
  if (businessRow && (await isBlocked(consumerId, businessRow.user_id))) {
    throw new MessagingError('This conversation can\u2019t be started.')
  }

  const chargeable = await consumesAllowance(initiatedBy)

  if (chargeable) {
    const allowed = await tryConsumeAllowance(businessId)
    if (!allowed) {
      throw new AllowanceExceededError(
        'This business has used all of its free customer conversations this month. Upgrading unlocks more.'
      )
    }
  }

  const { data, error } = await supabase
    .from('conversations')
    .insert({
      request_id: requestId,
      consumer_id: consumerId,
      business_id: businessId,
      initiated_by: initiatedBy,
      unlocked_at: new Date().toISOString(),
    })
    .select('*')
    .single()

  if (error || !data) throw new MessagingError(error?.message ?? 'Could not start the conversation.')
  return mapConversation(data)
}

export async function getMessages(conversationId: number): Promise<Message[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('marketplace_messages').select('*').eq('conversation_id', conversationId).order('created_at', { ascending: true })
  return (data ?? []).map(mapMessage)
}

export async function sendMessage(conversationId: number, senderId: string, body: string): Promise<Message> {
  if (!dbConfigured()) throw new MessagingError('Marketplace database is not configured.')
  const trimmed = body.trim()
  if (!trimmed) throw new MessagingError('Message cannot be empty.')
  if (trimmed.length > 4000) throw new MessagingError('Message is too long.')

  const supabase = getSupabase()
  const conversation = await getConversationById(conversationId)
  if (!conversation) throw new MessagingError('Conversation not found.')

  const { data: business } = await supabase.from('business_profiles').select('user_id').eq('id', conversation.businessId).maybeSingle()
  const isParticipant = senderId === conversation.consumerId || senderId === business?.user_id
  if (!isParticipant) throw new MessagingError('You are not part of this conversation.')

  const otherUserId = senderId === conversation.consumerId ? business?.user_id : conversation.consumerId
  if (otherUserId && (await isBlocked(senderId, otherUserId))) {
    throw new MessagingError('You can\u2019t message this person.')
  }

  const { data, error } = await supabase
    .from('marketplace_messages')
    .insert({ conversation_id: conversationId, sender_id: senderId, body: trimmed })
    .select('*')
    .single()
  if (error || !data) throw new MessagingError(error?.message ?? 'Could not send the message.')
  return mapMessage(data)
}

export interface ConversationSummary extends Conversation {
  role: 'consumer' | 'business'
  lastMessageAt: string | null
  lastMessageBody: string | null
}

// "My conversations" across BOTH roles at once — one login can be a
// consumer on some threads and a business on others (section 16).
export async function getConversationsForUser(userId: string, businessId: number | null): Promise<ConversationSummary[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()

  const asConsumer = await supabase.from('conversations').select('*').eq('consumer_id', userId)
  const asBusiness = businessId != null ? await supabase.from('conversations').select('*').eq('business_id', businessId) : { data: [] }

  const rows: ConversationSummary[] = [
    ...(asConsumer.data ?? []).map((r) => ({ ...mapConversation(r), role: 'consumer' as const, lastMessageAt: null, lastMessageBody: null })),
    ...(asBusiness.data ?? []).map((r) => ({ ...mapConversation(r), role: 'business' as const, lastMessageAt: null, lastMessageBody: null })),
  ]
  if (rows.length === 0) return rows

  const { data: lastMessages } = await supabase
    .from('marketplace_messages')
    .select('conversation_id, body, created_at')
    .in('conversation_id', rows.map((r) => r.id))
    .order('created_at', { ascending: false })

  const latestByConversation = new Map<number, { body: string; created_at: string }>()
  for (const m of lastMessages ?? []) {
    if (!latestByConversation.has(m.conversation_id)) latestByConversation.set(m.conversation_id, m)
  }

  return rows
    .map((r) => {
      const latest = latestByConversation.get(r.id)
      return { ...r, lastMessageAt: latest?.created_at ?? r.createdAt, lastMessageBody: latest?.body ?? null }
    })
    .sort((a, b) => new Date(b.lastMessageAt ?? 0).getTime() - new Date(a.lastMessageAt ?? 0).getTime())
}

// How many distinct businesses have reached out about each request — shown
// on opportunity cards (one conversation row per business, enforced by the
// request_id+business_id lookup in getOrCreateConversation, so a plain
// count is already a distinct-business count).
export async function getConversationCountsByRequestIds(requestIds: number[]): Promise<Map<number, number>> {
  const counts = new Map<number, number>()
  if (!dbConfigured() || requestIds.length === 0) return counts
  const supabase = getSupabase()
  const { data } = await supabase.from('conversations').select('request_id').in('request_id', requestIds)
  for (const row of data ?? []) {
    counts.set(row.request_id, (counts.get(row.request_id) ?? 0) + 1)
  }
  return counts
}

export async function markCustomerAcquired(conversationId: number, businessUserId: string): Promise<void> {
  if (!dbConfigured()) throw new MessagingError('Marketplace database is not configured.')
  const supabase = getSupabase()
  const conversation = await getConversationById(conversationId)
  if (!conversation) throw new MessagingError('Conversation not found.')

  const { data: business } = await supabase.from('business_profiles').select('user_id').eq('id', conversation.businessId).maybeSingle()
  if (business?.user_id !== businessUserId) throw new MessagingError('Only the business in this conversation can mark this.')

  await supabase.from('conversations').update({ customer_acquired_at: new Date().toISOString() }).eq('id', conversationId)
}
