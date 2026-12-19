import type { Metadata } from 'next'
import Link from 'next/link'
import { Trophy } from 'lucide-react'
import { getLeaderboard, LEADERBOARD_MIN_RESOLVED } from '@/lib/userProfiles'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Leaderboard: ${SITE_NAME}` }
export const revalidate = 300

export default async function LeaderboardPage() {
  const rows = await getLeaderboard(50)

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-2">
        <Trophy className="h-5 w-5 text-achievement" />
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Leaderboard</h1>
      </div>
      <p className="mt-1 text-sm text-muted">
        Ranked by prediction accuracy — requires at least {LEADERBOARD_MIN_RESOLVED} resolved predictions.
      </p>

      <div className="mt-6">
        {rows.length === 0 ? (
          <div className="rounded-card border border-line bg-panel px-4 py-10 text-center">
            <p className="text-sm text-muted">
              Become a founding predictor. Build your record and earn your place — it takes {LEADERBOARD_MIN_RESOLVED} resolved predictions to qualify.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-sm bg-accent px-4 py-2.5 text-sm font-semibold text-bg transition hover:opacity-90"
            >
              Make your first prediction →
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-line rounded-card border border-line bg-panel px-4 py-1">
            {rows.map((row, i) => (
              <Link
                key={row.userId}
                href={`/u/${row.username}`}
                className="flex items-center gap-3 py-3 transition hover:bg-raised/50 first:pt-0 last:pb-0"
              >
                <span className={`w-6 shrink-0 text-sm font-semibold ${i < 3 ? 'text-achievement' : 'text-muted'}`}>
                  {i + 1}
                </span>
                <span className="flex-1 truncate text-sm font-medium text-ink">{row.username}</span>
                <span className="shrink-0 text-xs text-muted">
                  {row.correct}/{row.resolved} correct
                </span>
                <span className="w-12 shrink-0 text-right text-sm font-semibold text-good">{row.accuracyPct}%</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
