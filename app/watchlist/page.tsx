import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { getWatchlist } from '@/lib/watchlist'
import { toggleWatchlist } from './actions'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Watchlist: ${SITE_NAME}` }

export default async function WatchlistPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const teams = await getWatchlist(user.id)

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Watchlist</h1>
      <p className="mt-1 text-sm text-muted">Teams you&apos;re following. Add more from any team page.</p>

      {teams.length === 0 ? (
        <p className="mt-8 text-center text-sm text-muted">
          Nothing here yet. Open a team from{' '}
          <Link href="/upcoming" className="text-accent hover:underline">
            Upcoming Matches
          </Link>{' '}
          and add it.
        </p>
      ) : (
        <div className="mt-6 divide-y divide-line rounded-card border border-line bg-panel">
          {teams.map((t) => (
            <div key={t.teamId} className="flex items-center gap-3 p-4">
              {t.teamCrest ? (
                <Image src={t.teamCrest} alt="" width={28} height={28} className="h-7 w-7 object-contain" unoptimized />
              ) : (
                <div className="h-7 w-7 rounded-full bg-raised" />
              )}
              <Link href={`/teams/${t.teamId}`} className="flex-1 text-sm font-medium text-ink hover:text-accent">
                {t.teamName}
              </Link>
              <form action={toggleWatchlist}>
                <input type="hidden" name="teamId" value={t.teamId} />
                <input type="hidden" name="action" value="remove" />
                <button type="submit" className="text-xs font-medium text-muted hover:text-red-400">
                  Remove
                </button>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
