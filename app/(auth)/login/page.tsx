import type { Metadata } from 'next'
import Link from 'next/link'
import { login } from '../actions'
import { SITE_NAME } from '@/config/site'
import GoogleSignInButton from '@/components/auth/GoogleSignInButton'

export const metadata: Metadata = { title: `Sign in: ${SITE_NAME}` }

export default function LoginPage({
  searchParams,
}: {
  searchParams: { error?: string; return?: string; vote?: string }
}) {
  const carryParams = new URLSearchParams()
  if (searchParams.return) carryParams.set('return', searchParams.return)
  if (searchParams.vote) carryParams.set('vote', searchParams.vote)
  const signupHref = carryParams.toString() ? `/signup?${carryParams.toString()}` : '/signup'

  return (
    <div className="mx-auto flex max-w-sm flex-col px-6 py-16">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Sign in</h1>
      <p className="mt-1 text-sm text-muted">
        No account?{' '}
        <Link href={signupHref} className="text-accent hover:underline">
          Sign up
        </Link>
      </p>

      {searchParams.error && (
        <p className="mt-4 rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-400">
          {searchParams.error}
        </p>
      )}

      <div className="mt-6">
        <GoogleSignInButton returnTo={searchParams.return} vote={searchParams.vote} />
      </div>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-line" />
        <span className="text-xs text-muted">or</span>
        <div className="h-px flex-1 bg-line" />
      </div>

      <form action={login} className="space-y-4">
        <input type="hidden" name="return" value={searchParams.return ?? ''} />
        <input type="hidden" name="vote" value={searchParams.vote ?? ''} />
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
            autoComplete="current-password"
            className="field-input"
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-sm bg-accent py-3 font-semibold text-bg transition hover:opacity-90"
        >
          Sign in
        </button>
      </form>
    </div>
  )
}
