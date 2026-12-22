import { getSupabase, dbConfigured } from './supabase'

export type NotificationType = 'opportunity_match' | 'new_message' | 'trial_ending'

export interface Notification {
  id: number
  userId: string
  type: NotificationType
  title: string
  body: string | null
  link: string | null
  readAt: string | null
  createdAt: string
}

function mapNotification(row: {
  id: number
  user_id: string
  type: string
  title: string
  body: string | null
  link: string | null
  read_at: string | null
  created_at: string
}): Notification {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type as NotificationType,
    title: row.title,
    body: row.body,
    link: row.link,
    readAt: row.read_at,
    createdAt: row.created_at,
  }
}

export async function createNotification(input: {
  userId: string
  type: NotificationType
  title: string
  body?: string | null
  link?: string | null
}): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('marketplace_notifications').insert({
    user_id: input.userId,
    type: input.type,
    title: input.title,
    body: input.body ?? null,
    link: input.link ?? null,
  })
}

export async function getNotifications(userId: string, limit = 30): Promise<Notification[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('marketplace_notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(limit)
  return (data ?? []).map(mapNotification)
}

export async function getUnreadCount(userId: string): Promise<number> {
  if (!dbConfigured()) return 0
  const supabase = getSupabase()
  const { count } = await supabase.from('marketplace_notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('read_at', null)
  return count ?? 0
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('marketplace_notifications').update({ read_at: new Date().toISOString() }).eq('user_id', userId).is('read_at', null)
}

export interface NotificationPreferences {
  digestFrequency: 'instant' | 'daily'
  emailEnabled: boolean
  unsubscribedAt: string | null
}

const DEFAULT_PREFERENCES: NotificationPreferences = { digestFrequency: 'daily', emailEnabled: true, unsubscribedAt: null }

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  if (!dbConfigured()) return DEFAULT_PREFERENCES
  const supabase = getSupabase()
  const { data } = await supabase.from('notification_preferences').select('*').eq('user_id', userId).maybeSingle()
  if (!data) return DEFAULT_PREFERENCES
  return { digestFrequency: data.digest_frequency, emailEnabled: data.email_enabled, unsubscribedAt: data.unsubscribed_at }
}

export async function updateNotificationPreferences(
  userId: string,
  prefs: Partial<{ digestFrequency: 'instant' | 'daily'; emailEnabled: boolean }>
): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  const patch: Record<string, unknown> = { user_id: userId }
  if (prefs.digestFrequency) patch.digest_frequency = prefs.digestFrequency
  if (prefs.emailEnabled !== undefined) patch.email_enabled = prefs.emailEnabled
  await supabase.from('notification_preferences').upsert(patch, { onConflict: 'user_id' })
}

export async function unsubscribeFromEmail(userId: string): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('notification_preferences').upsert(
    { user_id: userId, email_enabled: false, unsubscribed_at: new Date().toISOString() },
    { onConflict: 'user_id' }
  )
}
