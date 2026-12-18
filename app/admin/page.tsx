import { getAdminOverviewCounts, getRecentGenerationRuns } from '@/lib/adminDashboard'
import { runGenerationNow } from './actions'

export const dynamic = 'force-dynamic'

export default async function AdminOverviewPage({ searchParams }: { searchParams: { ran?: string } }) {
  const [counts, runs] = await Promise.all([getAdminOverviewCounts(), getRecentGenerationRuns(10)])

  return (
    <div className="space-y-6">
      {searchParams.ran && (
        <p className="rounded-sm border border-good/30 bg-good/10 px-3 py-2 text-sm text-good">
          Generation cycle ran — see the row below.
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-card border border-line bg-panel p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted/70">Total predictions</p>
          <p className="mt-1 font-grotesk text-2xl font-semibold text-ink">{counts.total}</p>
        </div>
        <div className="rounded-card border border-line bg-panel p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted/70">Open</p>
          <p className="mt-1 font-grotesk text-2xl font-semibold text-ink">{counts.byStatus.open ?? 0}</p>
        </div>
        <div className="rounded-card border border-line bg-panel p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted/70">Awaiting your review</p>
          <p className="mt-1 font-grotesk text-2xl font-semibold text-achievement">{counts.byStatus.awaiting_resolution ?? 0}</p>
        </div>
      </section>

      <section className="rounded-card border border-line bg-panel p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-grotesk text-base font-semibold text-ink">Generation runs</h2>
            <p className="text-xs text-muted/70">Daily cron, plus Discover&apos;s on-demand freshness backstop.</p>
          </div>
          <form action={runGenerationNow}>
            <button type="submit" className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
              Run now
            </button>
          </form>
        </div>

        {runs.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No generation runs yet.</p>
        ) : (
          <div className="divide-y divide-line text-sm">
            {runs.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                <span className="w-40 shrink-0 text-xs text-muted">{new Date(r.startedAt).toLocaleString()}</span>
                <span className="text-ink">+{r.generatedCount} generated</span>
                <span className="text-muted">{r.skippedCount} skipped</span>
                <span className="text-good">{r.resolvedCount} resolved</span>
                {r.errors.length > 0 && (
                  <span className="text-red-400" title={r.errors.join('; ')}>
                    {r.errors.length} error{r.errors.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-card border border-line bg-panel p-5">
        <h2 className="font-grotesk text-base font-semibold text-ink">By category</h2>
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          {Object.entries(counts.byCategory).map(([category, count]) => (
            <span key={category} className="rounded-sm border border-line bg-raised/60 px-3 py-1.5 text-ink">
              {category}: {count}
            </span>
          ))}
        </div>
      </section>
    </div>
  )
}
