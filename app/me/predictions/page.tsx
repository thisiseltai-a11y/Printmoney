import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/server'
import { getMyVotes } from '@/lib/predictions'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `My Predictions: ${SITE_NAME}` }

function StatusBadge({ displayStatus, correct }: { displayStatus: string; correct: boolean | null }) {
  if (displayStatus === 'resolved') {
    return (
      <span className={`shrink-0 text-xs font-semibold ${correct ? 'text-good' : 'text-critical'}`}>
        {correct ? 'Correct' : 'Incorrect'}
      </span>
    )
  }
  if (displayStatus === 'voided') return <span className="shrink-0 text-xs text-muted">Voided</span>
  if (displayStatus === 'open') return <span className="shrink-0 text-xs text-accent">Open</span>
  return <span className="shrink-0 text-xs text-muted">Locked</span>
}

export default async function MyPredictionsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?return=/me/predictions')

  const votes = await getMyVotes(user.id, 100)
  const open = votes.filter((v) => v.displayStatus === 'open' || v.displayStatus === 'awaiting_resolution')
  const decided = votes.filter((v) => v.displayStatus === 'resolved' || v.displayStatus === 'voided')

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="font-grotesk text-2xl font-semibold text-ink">My Predictions</h1>
      <p className="mt-1 text-sm text-muted">Everything you&apos;ve predicted, open and resolved.</p>

      {votes.length === 0 && (
        <p className="mt-8 rounded-card border border-line bg-panel px-4 py-10 text-center text-sm text-muted">
          No predictions yet — head to{' '}
          <Link href="/upcoming" className="text-accent hover:underline">
            Upcoming Matches
          </Link>{' '}
          and make your first one.
        </p>
      )}

      {open.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted/70">Open &amp; awaiting result</h2>
          <div className="divide-y divide-line rounded-card border border-line bg-panel px-4 py-1">
            {open.map((v) => (
              <Link
                key={v.predictionId}
                href={`/predictions/${v.predictionId}`}
                className="flex items-center justify-between gap-3 py-3 transition hover:bg-raised/50 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{v.title}</p>
                  <p className="text-xs text-muted">Your pick: {v.yourOptionLabel}</p>
                </div>
                <StatusBadge displayStatus={v.displayStatus} correct={v.correct} />
              </Link>
            ))}
          </div>
        </div>
      )}

      {decided.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted/70">Resolved</h2>
          <div className="divide-y divide-line rounded-card border border-line bg-panel px-4 py-1">
            {decided.map((v) => (
              <Link
                key={v.predictionId}
                href={`/predictions/${v.predictionId}`}
                className="flex items-center justify-between gap-3 py-3 transition hover:bg-raised/50 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{v.title}</p>
                  <p className="text-xs text-muted">Your pick: {v.yourOptionLabel}</p>
                </div>
                <StatusBadge displayStatus={v.displayStatus} correct={v.correct} />
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
