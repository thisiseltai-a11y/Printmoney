import type { Metadata } from 'next'
import { ListChecks } from 'lucide-react'
import { getRecentFinishedMatches, SUPPORTED_COMPETITIONS } from '@/lib/footballData'
import { resolveMatchPredictions } from '@/lib/predictions'
import MatchRow from '@/components/football/MatchRow'
import FetchError from '@/components/football/FetchError'
import { SITE_NAME } from '@/config/site'

export const metadata: Metadata = { title: `Results: ${SITE_NAME}` }
export const revalidate = 300

export default async function ResultsPage() {
  const results = await Promise.all(
    SUPPORTED_COMPETITIONS.map(async (c) => {
      const { rows, error } = await getRecentFinishedMatches(c.code, 7)
      // Reuses the rows already fetched above — resolveMatchPredictions
      // resolves/voids a single match's predictions and does no fetching of
      // its own, so this never calls football-data.org a second time for
      // the same data (a prior version did, via a helper that re-fetched).
      if (rows.length > 0) {
        await Promise.all(rows.map((m) => resolveMatchPredictions(m).catch(() => {})))
      }
      return { competition: c, rows, error }
    })
  )

  const anyMatches = results.some((r) => r.rows.length > 0)

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-2">
        <ListChecks className="h-5 w-5 text-accent" />
        <h1 className="font-grotesk text-2xl font-semibold text-ink">Results</h1>
      </div>
      <p className="mt-1 text-sm text-muted">Finished matches from the last 7 days.</p>

      <div className="mt-6 space-y-6">
        {!anyMatches && results.every((r) => !r.error) && (
          <p className="rounded-card border border-line bg-panel px-4 py-10 text-center text-sm text-muted">
            No finished matches in the last 7 days.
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
