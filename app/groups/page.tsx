import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Users } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getMyGroups } from '@/lib/groups'
import { SITE_NAME } from '@/config/site'
import { createGroupAction, joinGroupAction } from './actions'

export const metadata: Metadata = { title: `My Groups: ${SITE_NAME}` }

export default async function GroupsPage({ searchParams }: { searchParams: { error?: string } }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/groups')
  const groups = await getMyGroups(user.id)

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5 text-accent" />
        <h1 className="font-grotesk text-2xl font-semibold text-ink">My Groups</h1>
      </div>
      <p className="mt-1 text-sm text-muted">
        Compete with friends — create a private group or join one with an invite code.
      </p>

      {searchParams.error && (
        <p className="mt-4 rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-400">
          {searchParams.error}
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <form action={createGroupAction} className="rounded-card border border-line bg-panel p-4">
          <p className="text-sm font-semibold text-ink">Create a group</p>
          <input
            name="name"
            type="text"
            required
            minLength={3}
            maxLength={40}
            placeholder="e.g. Sunday League"
            className="field-input mt-3"
          />
          <button
            type="submit"
            className="mt-3 w-full rounded-sm bg-accent py-2 text-sm font-semibold text-bg transition hover:opacity-90"
          >
            Create
          </button>
        </form>

        <form action={joinGroupAction} className="rounded-card border border-line bg-panel p-4">
          <p className="text-sm font-semibold text-ink">Join with invite code</p>
          <input
            name="invite_code"
            type="text"
            required
            minLength={6}
            maxLength={6}
            placeholder="e.g. 7K2PXQ"
            className="field-input mt-3 uppercase"
          />
          <button
            type="submit"
            className="mt-3 w-full rounded-sm border border-line py-2 text-sm font-semibold text-ink transition hover:border-accent/50"
          >
            Join
          </button>
        </form>
      </div>

      <div className="mt-8">
        {groups.length === 0 ? (
          <p className="rounded-card border border-line bg-panel px-4 py-10 text-center text-sm text-muted">
            You&apos;re not in any groups yet.
          </p>
        ) : (
          <div className="divide-y divide-line rounded-card border border-line bg-panel px-4 py-1">
            {groups.map((g) => (
              <Link
                key={g.id}
                href={`/groups/${g.id}`}
                className="flex items-center justify-between gap-3 py-3 transition hover:bg-raised/50 first:pt-0 last:pb-0"
              >
                <span className="text-sm font-medium text-ink">{g.name}</span>
                <span className="text-xs text-muted">
                  {g.memberCount} {g.memberCount === 1 ? 'member' : 'members'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
