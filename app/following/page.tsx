import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Heart } from 'lucide-react'
import { getCurrentUser } from '@/lib/supabase/server'
import { getFollowing } from '@/lib/following'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Following: ${SITE_NAME}` }

export default async function FollowingPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/following')
  const following = await getFollowing(user.id)

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-2">
        <Heart className="h-5 w-5 text-accent" />
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Following</h1>
      </div>
      <p className="mt-1 text-sm text-muted">Fans whose prediction record you&apos;re keeping an eye on.</p>

      <div className="mt-6">
        {following.length === 0 ? (
          <p className="rounded-card border border-line bg-panel px-4 py-10 text-center text-sm text-muted">
            You&apos;re not following anyone yet — visit a profile and follow them.
          </p>
        ) : (
          <div className="divide-y divide-line rounded-card border border-line bg-panel px-4 py-1">
            {following.map((f) => (
              <Link
                key={f.userId}
                href={`/u/${f.username}`}
                className="flex items-center gap-3 py-3 transition hover:bg-raised/50 first:pt-0 last:pb-0"
              >
                <span className="text-sm font-medium text-ink">{f.username}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
