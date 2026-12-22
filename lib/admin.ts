// Server-side-only admin authorization. Deliberately the simplest thing
// that satisfies "proper server-side administrator authorization": a
// comma-separated email allowlist in an env var, never trusted from the
// client, checked fresh on every admin page/action. No new paid service,
// no separate admin-role table to keep in sync.
import type { User } from '@supabase/supabase-js'
import { getCurrentUser } from './supabase/server'
import { getSupabase, dbConfigured } from './supabase'

function adminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  )
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false
  return adminEmails().has(email.toLowerCase())
}

// Marks a specific browser as the site owner's own device — set once via
// the toggle on /admin/analytics (app/admin/actions.ts's
// setInternalTrafficCookie), independent of whether that browser is
// currently signed in. This is what lets "my devices, including when
// browsing while logged out" be excluded: an admin session already implies
// internal, but a logged-out tab on the same browser has no session to
// check, so it needs its own persistent marker.
export const INTERNAL_TRAFFIC_COOKIE = 'byt_internal'

// Shared by app/api/track/route.ts and app/(auth)/actions.ts so both tag
// analytics_events rows with the same two signals the same way: true when
// the request came from a signed-in admin account, or from a browser this
// cookie has marked as internal (which includes every admin session, since
// the toggle only works for an admin to set in the first place).
export function isInternalTraffic(internalCookieValue: string | undefined, email: string | null | undefined): boolean {
  return isAdminEmail(email) || internalCookieValue === '1'
}

// Resolves the signed-in user only if they're an admin — the one check
// every admin page/server action should call before doing anything else.
export async function requireAdmin(): Promise<User | null> {
  const user = await getCurrentUser()
  if (!user || !isAdminEmail(user.email)) return null
  return user
}

// Every admin write calls this — "review administrative audit logs" in the
// spec is just a read of this table, so every mutating admin action logs
// one row here, not a subset chosen ad hoc per action.
export async function logAdminAction(
  adminUserId: string,
  action: string,
  targetType: string,
  targetId?: string | number | null,
  detail?: Record<string, unknown>
): Promise<void> {
  if (!dbConfigured()) return
  const supabase = getSupabase()
  await supabase.from('admin_audit_log').insert({
    admin_user_id: adminUserId,
    action,
    target_type: targetType,
    target_id: targetId != null ? String(targetId) : null,
    detail: detail ?? null,
  })
}

export interface AuditLogRow {
  id: number
  adminUserId: string | null
  action: string
  targetType: string
  targetId: string | null
  detail: Record<string, unknown> | null
  createdAt: string
}

export async function listAuditLog(limit = 50): Promise<AuditLogRow[]> {
  if (!dbConfigured()) return []
  const supabase = getSupabase()
  const { data } = await supabase.from('admin_audit_log').select('*').order('created_at', { ascending: false }).limit(limit)
  return (data ?? []).map((r) => ({
    id: r.id,
    adminUserId: r.admin_user_id,
    action: r.action,
    targetType: r.target_type,
    targetId: r.target_id,
    detail: r.detail,
    createdAt: r.created_at,
  }))
}
