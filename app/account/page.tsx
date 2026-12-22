import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import Link from 'next/link'
import { getUsername } from '@/lib/userProfiles'
import { getNotificationPreferences } from '@/lib/notifications'
import { getBusinessProfileByUserId } from '@/lib/businesses'
import { getEffectivePlan } from '@/lib/subscriptions'
import { listBlockedUserIds } from '@/lib/trustSafety'
import { getUsernamesByIds } from '@/lib/userProfiles'
import { getSupabase, dbConfigured } from '@/lib/supabase'
import { signOut } from '../(auth)/actions'
import { setUsername, updateNotificationSettings, unsubscribeFromAllEmail, unblockUserAction } from './actions'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Account: ${SITE_NAME}` }

export default async function AccountPage({
  searchParams,
}: {
  searchParams: { error?: string; username_updated?: string; notifications_updated?: string }
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const [username, notificationPrefs, business] = await Promise.all([
    getUsername(user.id),
    getNotificationPreferences(user.id),
    getBusinessProfileByUserId(user.id),
  ])
  const effectivePlan = business ? await getEffectivePlan(business.id) : null

  const blockedIds = await listBlockedUserIds(user.id)
  const blockedUsernames = blockedIds.length ? await getUsernamesByIds(blockedIds) : new Map<string, string>()
  let blockedBusinessNames = new Map<string, string>()
  if (blockedIds.length && dbConfigured()) {
    const { data: blockedBusinesses } = await getSupabase().from('business_profiles').select('user_id, business_name').in('user_id', blockedIds)
    blockedBusinessNames = new Map((blockedBusinesses ?? []).map((b) => [b.user_id, b.business_name]))
  }
  const blockedUsers = blockedIds.map((id) => ({
    id,
    label: blockedBusinessNames.get(id) ?? (blockedUsernames.get(id) ? `@${blockedUsernames.get(id)}` : 'Unknown user'),
  }))

  return (
    <div className="mx-auto max-w-lg px-6 py-16">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Account</h1>

      <div className="mt-6 rounded-card border border-line bg-panel p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted/70">Email</p>
        <p className="mt-1 text-sm text-ink">{user.email}</p>

        <p className="mt-4 text-xs font-medium uppercase tracking-wide text-muted/70">Plan</p>
        {business ? (
          <p className="mt-1 text-sm text-ink">
            {effectivePlan?.plan.name}
            {effectivePlan?.isComplimentary && <span className="text-muted"> — complimentary</span>}{' '}
            <Link href="/pricing" className="text-accent hover:underline">
              Manage plan
            </Link>
          </p>
        ) : (
          <p className="mt-1 text-sm text-ink">
            Free <span className="text-muted">— plans apply to businesses only</span>
          </p>
        )}
      </div>

      <div className="mt-6 rounded-card border border-line bg-panel p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted/70">Username</p>
        {username ? (
          <p className="mt-1 text-sm text-ink">
            @{username} <span className="text-muted">— used for messaging and your profile</span>
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted">
            You don&apos;t have one set yet — your email shows in its place until you pick one.
          </p>
        )}

        {searchParams.username_updated && (
          <p className="mt-3 rounded-sm border border-good/30 bg-good/10 px-3 py-2 text-sm text-good">
            Username updated.
          </p>
        )}
        {searchParams.error && (
          <p className="mt-3 rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-400">
            {searchParams.error}
          </p>
        )}

        <form action={setUsername} className="mt-4 flex gap-2">
          <input
            name="username"
            type="text"
            required
            minLength={3}
            maxLength={20}
            pattern="[a-z0-9_]+"
            title="Lowercase letters, numbers, underscores only"
            defaultValue={username ?? ''}
            placeholder="e.g. gunnerjack"
            className="field-input flex-1"
          />
          <button
            type="submit"
            className="shrink-0 rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
          >
            {username ? 'Update' : 'Save'}
          </button>
        </form>
      </div>

      <div className="mt-6 rounded-card border border-line bg-panel p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted/70">Notifications</p>

        {searchParams.notifications_updated && (
          <p className="mt-3 rounded-sm border border-good/30 bg-good/10 px-3 py-2 text-sm text-good">Saved.</p>
        )}

        <form action={updateNotificationSettings} className="mt-3 space-y-3">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" name="emailEnabled" defaultChecked={notificationPrefs.emailEnabled} className="h-4 w-4 accent-accent" />
            Email me about new matches and messages
          </label>
          <div>
            <p className="mb-1 text-xs text-muted">How often?</p>
            <select name="digestFrequency" defaultValue={notificationPrefs.digestFrequency} className="field-input max-w-xs">
              <option value="daily">Daily digest</option>
              <option value="instant">Instantly</option>
            </select>
            <p className="mt-1 text-xs text-muted/80">
              New businesses get instant emails free for their first 7 days after their first match.
            </p>
          </div>
          <button type="submit" className="rounded-sm border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-accent/50">
            Save notification settings
          </button>
        </form>

        {!notificationPrefs.unsubscribedAt && (
          <form action={unsubscribeFromAllEmail} className="mt-3">
            <button type="submit" className="text-xs font-medium text-muted hover:text-critical">
              Unsubscribe from all emails
            </button>
          </form>
        )}
      </div>

      {blockedUsers.length > 0 && (
        <div className="mt-6 rounded-card border border-line bg-panel p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-muted/70">Blocked</p>
          <ul className="mt-3 space-y-2">
            {blockedUsers.map((b) => (
              <li key={b.id} className="flex items-center justify-between text-sm text-ink">
                <span>{b.label}</span>
                <form action={unblockUserAction}>
                  <input type="hidden" name="userId" value={b.id} />
                  <button type="submit" className="text-xs font-medium text-accent hover:underline">
                    Unblock
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form action={signOut} className="mt-6">
        <button
          type="submit"
          className="rounded-sm border border-line px-4 py-2 text-sm font-medium text-ink transition hover:border-accent/50"
        >
          Sign out
        </button>
      </form>
    </div>
  )
}
