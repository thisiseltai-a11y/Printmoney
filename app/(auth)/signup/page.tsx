import type { Metadata } from 'next'
import Link from 'next/link'
import { signup } from '../actions'
import { SITE_NAME } from '@/config/site'
import GoogleSignInButton from '@/components/auth/GoogleSignInButton'
import Logo from '@/components/brand/Logo'

export const metadata: Metadata = { title: `Sign up: ${SITE_NAME}` }

export default function SignupPage({
  searchParams,
}: {
  searchParams: { error?: string; check_email?: string; return?: string }
}) {
  if (searchParams.check_email) {
    const confirmCarry = new URLSearchParams()
    if (searchParams.return) confirmCarry.set('return', searchParams.return)
    const confirmLoginHref = confirmCarry.toString() ? `/login?${confirmCarry.toString()}` : '/login'
    return (
      <div className="mx-auto flex max-w-sm flex-col px-6 py-16 text-center">
        <Link href="/" className="mx-auto mb-8">
          <Logo size={28} />
        </Link>
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Check your email</h1>
        <p className="mt-3 text-sm text-muted">We sent you a confirmation link. Click it, then come back and sign in.</p>
        <Link href={confirmLoginHref} className="mt-6 text-sm font-medium text-accent hover:underline">
          Back to sign in
        </Link>
      </div>
    )
  }

  const carryParams = new URLSearchParams()
  if (searchParams.return) carryParams.set('return', searchParams.return)
  const loginHref = carryParams.toString() ? `/login?${carryParams.toString()}` : '/login'

  return (
    <div className="mx-auto flex max-w-sm flex-col px-6 py-16">
      <Link href="/" className="mb-8">
        <Logo size={28} />
      </Link>
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Create your free account</h1>
      <p className="mt-1 text-sm text-muted">
        Post requests and message local businesses directly.{' '}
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

      <div className="mt-6">
        <GoogleSignInButton returnTo={searchParams.return} />
      </div>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-line" />
        <span className="text-xs text-muted">or</span>
        <div className="h-px flex-1 bg-line" />
      </div>

      <form action={signup} className="space-y-4">
        <input type="hidden" name="return" value={searchParams.return ?? ''} />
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
            placeholder="e.g. janedoe"
            className="field-input"
          />
          <p className="mt-1 text-xs text-muted/70">This is private to your account — used for messaging and your profile.</p>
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
          className="w-full rounded-sm bg-accent py-3 font-semibold text-white transition hover:opacity-90"
        >
          Sign up
        </button>
      </form>
    </div>
  )
}
