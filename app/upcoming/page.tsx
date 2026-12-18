import type { Metadata } from 'next'
import { CalendarClock } from 'lucide-react'
import { getUpcomingLeagueMatches, SUPPORTED_COMPETITIONS } from '@/lib/footballData'
import { ensurePredictionsForMatch } from '@/lib/predictions'
import MatchRow from '@/components/football/MatchRow'
import FetchError from '@/components/football/FetchError'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Upcoming matches: ${SITE_NAME}` }
export const revalidate = 300

export default async function UpcomingPage() {
  const results = await Promise.all(
    SUPPORTED_COMPETITIONS.map(async (c) => {
      const { rows, error } = await getUpcomingLeagueMatches(c.code, 10)
      // Awaited (not fire-and-forget): a serverless function can be frozen
      // right after the response is sent, so a detached background write
      // isn't guaranteed to finish. Keeps the prediction pipeline topped up
      // for whatever matches people are actually browsing. Reuses the rows
      // already fetched above instead of calling a helper that would
      // re-fetch the same football-data.org endpoint a second time.
      if (rows.length > 0) {
        await Promise.all(rows.map((m) => ensurePredictionsForMatch(m, c.code).catch(() => {})))
      }
      return { competition: c, rows, error }
    })
  )

  const anyMatches = results.some((r) => r.rows.length > 0)

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-2">
        <CalendarClock className="h-5 w-5 text-accent" />
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Upcoming Matches</h1>
      </div>
      <p className="mt-1 text-sm text-muted">The next fixtures across your competitions — open one to predict.</p>

      <div className="mt-6 space-y-6">
        {!anyMatches && results.every((r) => !r.error) && (
          <p className="rounded-card border border-line bg-panel px-4 py-10 text-center text-sm text-muted">
            No upcoming fixtures in the next 10 days.
          </p>
        )}
        {results.map(({ competition, rows, error }) =>
          rows.length === 0 && !error ? null : (
            <section key={competition.code}>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted/70">{competition.name}</h2>
              {error ? (
                <FetchError message={error} />
              ) : (
                <div className="divide-y divide-line rounded-card border border-line bg-panel px-4 py-1">
                  {rows.map((m) => (
                    <MatchRow key={m.id} match={m} />
                  ))}
                </div>
              )}
            </section>
          )
        )}
      </div>
    </div>
  )
}
