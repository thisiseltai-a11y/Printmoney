// Admin-togglable platform-wide settings (incoming-message monetization
// mode, expiry windows, etc.) — one jsonb row per key rather than a column
// per setting, so adding a new toggle never needs a migration.
import { getSupabase, dbConfigured } from './supabase'

export async function getPlatformSetting<T>(key: string, fallback: T): Promise<T> {
  if (!dbConfigured()) return fallback
  const supabase = getSupabase()
  const { data } = await supabase.from('platform_settings').select('value').eq('key', key).maybeSingle()
  return data ? (data.value as T) : fallback
}

export async function getPlatformSettings(keys: string[]): Promise<Record<string, unknown>> {
  const result: Record<string, unknown> = {}
  if (!dbConfigured() || keys.length === 0) return result
  const supabase = getSupabase()
  const { data } = await supabase.from('platform_settings').select('key, value').in('key', keys)
  for (const row of data ?? []) result[row.key] = row.value
  return result
}

export async function setPlatformSetting(key: string, value: unknown): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('platform_settings').upsert({ key, value })
}

// Incoming-message monetization mode (section 8 of the pivot brief):
// 'A' — only business-initiated conversations consume the business's
// allowance (a consumer messaging a business they didn't hear from first
// is always free to receive); 'B' — both directions consume it.
export type MonetizationMode = 'A' | 'B'

export async function getMonetizationMode(): Promise<MonetizationMode> {
  return getPlatformSetting<MonetizationMode>('incoming_message_monetization_mode', 'A')
}
