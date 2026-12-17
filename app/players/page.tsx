import type { Metadata } from 'next'
import Link from 'next/link'
import DataGapNotice from '@/components/DataGapNotice'

export const metadata: Metadata = { title: 'Players: SharpEdge' }

export default function PlayersPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">Players</h1>
      <div className="mt-6">
        <DataGapNotice
          title="A full player directory needs a different data plan"
          body="football-data.org's free tier has no bulk player search — only a squad list per team, and fetching every squad in a competition would blow past the free rate limit. In the meantime, browse players through a team's page."
        />
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        Start from{' '}
        <Link href="/matches" className="text-accent hover:underline">
          Match Analysis
        </Link>{' '}
        or a{' '}
        <Link href="/" className="text-accent hover:underline">
          league table
        </Link>{' '}
        to open a team and see its squad.
      </p>
    </div>
  )
}
