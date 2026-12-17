import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { signOut } from '../(auth)/actions'

export const metadata: Metadata = { title: 'Account: SharpEdge' }

export default async function AccountPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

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
