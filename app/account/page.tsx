import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { getUsername } from '@/lib/userProfiles'
import { signOut } from '../(auth)/actions'
import { setUsername } from './actions'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Account: ${SITE_NAME}` }

export default async function AccountPage({
  searchParams,
}: {
  searchParams: { error?: string; username_updated?: string }
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const username = await getUsername(user.id)

  return (
    <div className="mx-auto max-w-lg px-6 py-16">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Account</h1>

      <div className="mt-6 rounded-card border border-line bg-panel p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted/70">Email</p>
        <p className="mt-1 text-sm text-ink">{user.email}</p>

        <p className="mt-4 text-xs font-medium uppercase tracking-wide text-muted/70">Plan</p>
        <p className="mt-1 text-sm text-ink">
          Free <span className="text-muted">— paid plans aren&apos;t available yet</span>
        </p>
      </div>

      <div className="mt-6 rounded-card border border-line bg-panel p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted/70">Username</p>
        {username ? (
          <p className="mt-1 text-sm text-ink">
            @{username} <span className="text-muted">— shown on your votes, comments and profile</span>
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
            className="shrink-0 rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-90"
          >
            {username ? 'Update' : 'Save'}
          </button>
        </form>
      </div>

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
