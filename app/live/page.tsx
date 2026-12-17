import type { Metadata } from 'next'
import Link from 'next/link'
import { Radio } from 'lucide-react'
import { getLiveMatches } from '@/lib/footballData'
import MatchRow from '@/components/football/MatchRow'
import FetchError from '@/components/football/FetchError'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Live matches: ${SITE_NAME}` }
export const revalidate = 60

export default async function LivePage() {
  const { rows, error } = await getLiveMatches()

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-2">
        <Radio className="h-5 w-5 text-live" />
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Live Matches</h1>
      </div>
      <p className="mt-1 text-sm text-muted">Scores update automatically as matches progress.</p>

      <div className="mt-6">
        {error && <FetchError message={error} />}
        {!error && rows.length === 0 && (
          <p className="rounded-card border border-line bg-panel px-4 py-10 text-center text-sm text-muted">
            Nothing live right now — check{' '}
            <Link href="/upcoming" className="text-accent hover:underline">
              Upcoming Matches
            </Link>{' '}
            for what&apos;s next.
          </p>
        )}
        {rows.length > 0 && (
          <div className="divide-y divide-line rounded-card border border-line bg-panel px-4 py-1">
            {rows.map((m) => (
              <MatchRow key={m.id} match={m} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
