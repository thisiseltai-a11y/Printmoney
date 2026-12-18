import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { Users } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getGroup, isGroupMember, getGroupLeaderboard } from '@/lib/groups'
import { SITE_NAME } from '@/config/site'

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const group = await getGroup(Number(params.id))
  return { title: group ? `${group.name}: ${SITE_NAME}` : `Group: ${SITE_NAME}` }
}

export default async function GroupDetailPage({ params }: { params: { id: string } }) {
  const groupId = Number(params.id)
  if (!Number.isFinite(groupId)) notFound()

  const user = await getCurrentUser()
  if (!user) redirect(`/login?return=/groups/${groupId}`)

  const group = await getGroup(groupId)
  if (!group) notFound()

  // Private by design — only members can see who's in it or how they're
  // doing, so a non-member is sent back to their own groups list rather
  // than shown a 404 (which would leak "this id exists").
  const member = await isGroupMember(groupId, user.id)
  if (!member) redirect('/groups')

  const leaderboard = await getGroupLeaderboard(groupId)

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link href="/groups" className="text-xs font-medium text-accent hover:underline">
        ← My Groups
      </Link>
      <div className="mt-2 flex items-center gap-2">
        <Users className="h-5 w-5 text-accent" />
        <h1 className="font-grotesk text-2xl font-semibold text-ink">{group.name}</h1>
      </div>

      <div className="mt-4 rounded-card border border-line bg-panel p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted/70">Invite code</p>
        <p className="mt-1 font-mono text-lg font-semibold tracking-widest text-ink">{group.inviteCode}</p>
        <p className="mt-1 text-xs text-muted">Share this with friends — they can join from the My Groups page.</p>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 font-grotesk text-lg font-semibold text-ink">Leaderboard</h2>
        <div className="divide-y divide-line rounded-card border border-line bg-panel px-4 py-1">
          {leaderboard.map((row, i) => (
            <Link
              key={row.userId}
              href={`/u/${row.username}`}
              className="flex items-center gap-3 py-3 transition hover:bg-raised/50 first:pt-0 last:pb-0"
            >
              <span className="w-5 shrink-0 text-sm font-semibold text-muted">{i + 1}</span>
              <span className="flex-1 truncate text-sm font-medium text-ink">{row.username}</span>
              <span className="shrink-0 text-xs text-muted">
                {row.resolved > 0 ? `${row.correct}/${row.resolved} correct` : 'No resolved picks yet'}
              </span>
              <span className="w-10 shrink-0 text-right text-sm font-semibold text-good">
                {row.accuracyPct !== null ? `${row.accuracyPct}%` : '—'}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
