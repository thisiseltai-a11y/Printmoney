import type { Metadata } from 'next'
import { completeProfile } from '../../actions'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Create your username: ${SITE_NAME}` }

// Reached only from app/auth/callback/route.ts, for a first-time Google
// sign-in — the Supabase Auth account already exists, it just has no
// user_profiles row (and therefore no username) yet.
export default function CompleteProfilePage({
  searchParams,
}: {
  searchParams: { error?: string; return?: string; vote?: string }
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-col px-6 py-16">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">One more step</h1>
      <p className="mt-1 text-sm text-muted">Pick a username to finish setting up your account.</p>

      {searchParams.error && (
        <p className="mt-4 rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-400">
          {searchParams.error}
        </p>
      )}

      <form action={completeProfile} className="mt-6 space-y-4">
        <input type="hidden" name="return" value={searchParams.return ?? ''} />
        <input type="hidden" name="vote" value={searchParams.vote ?? ''} />
        <div>
          <label htmlFor="username" className="mb-1 block text-xs font-medium text-muted">
            Username
          </label>
          <input
            id="username"
            name="username"
            type="text"
            required
            minLength={3}
            maxLength={20}
            pattern="[a-z0-9_]+"
            title="Lowercase letters, numbers, underscores only"
            autoComplete="username"
            autoFocus
            placeholder="e.g. gunnerjack"
            className="field-input"
          />
          <p className="mt-1 text-xs text-muted/70">This is public — shown on your profile, votes and comments.</p>
        </div>
        <button
          type="submit"
          className="w-full rounded-sm bg-accent py-3 font-semibold text-bg transition hover:opacity-90"
        >
          Continue
        </button>
      </form>
    </div>
  )
}
