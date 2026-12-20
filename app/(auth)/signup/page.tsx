import type { Metadata } from 'next'
import Link from 'next/link'
import { signup } from '../actions'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Sign up: ${SITE_NAME}` }

export default function SignupPage({
  searchParams,
}: {
  searchParams: { error?: string; check_email?: string; return?: string; vote?: string }
}) {
  if (searchParams.check_email) {
    const confirmCarry = new URLSearchParams()
    if (searchParams.return) confirmCarry.set('return', searchParams.return)
    if (searchParams.vote) confirmCarry.set('vote', searchParams.vote)
    const confirmLoginHref = confirmCarry.toString() ? `/login?${confirmCarry.toString()}` : '/login'
    return (
      <div className="mx-auto flex max-w-sm flex-col px-6 py-16 text-center">
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Check your email</h1>
        <p className="mt-3 text-sm text-muted">
          We sent you a confirmation link. Click it, then come back and sign in
          {searchParams.vote ? ' — your pick will be saved as soon as you do.' : '.'}
        </p>
        <Link href={confirmLoginHref} className="mt-6 text-sm font-medium text-accent hover:underline">
          Back to sign in
        </Link>
      </div>
    )
  }

  const carryParams = new URLSearchParams()
  if (searchParams.return) carryParams.set('return', searchParams.return)
  if (searchParams.vote) carryParams.set('vote', searchParams.vote)
  const loginHref = carryParams.toString() ? `/login?${carryParams.toString()}` : '/login'

  return (
    <div className="mx-auto flex max-w-sm flex-col px-6 py-16">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Create your free account</h1>
      <p className="mt-1 text-sm text-muted">
        Save your predictions and build your football reputation.{' '}
        <Link href={loginHref} className="text-accent hover:underline">
          Sign in
        </Link>{' '}
        instead?
      </p>

      {searchParams.error && (
        <p className="mt-4 rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-400">
          {searchParams.error}
        </p>
      )}

      <form action={signup} className="mt-6 space-y-4">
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
            placeholder="e.g. gunnerjack"
            className="field-input"
          />
          <p className="mt-1 text-xs text-muted/70">This is public — shown on your profile, votes and comments.</p>
        </div>
        <div>
          <label htmlFor="email" className="mb-1 block text-xs font-medium text-muted">
            Email
          </label>
          <input id="email" name="email" type="email" required autoComplete="email" className="field-input" />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-xs font-medium text-muted">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            className="field-input"
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-sm bg-accent py-3 font-semibold text-bg transition hover:opacity-90"
        >
          Sign up
        </button>
      </form>
    </div>
  )
}
