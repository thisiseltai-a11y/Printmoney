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
