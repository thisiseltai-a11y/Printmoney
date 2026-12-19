import { getAdminOverviewCounts, getRecentGenerationRuns, getSyncQueueStatus, searchPlayerSyncRows } from '@/lib/adminDashboard'
import { SYNC_COMPETITIONS, currentSeason } from '@/lib/footballDataSync'
import { runGenerationNow, runSyncNow } from './actions'

export const dynamic = 'force-dynamic'
// Matches the cron route's own limit — runSyncNow (triggered from this
// page) paces its football-data.org calls the same way runSyncTick always
// has, and needs the same headroom to let a real batch of calls finish.
export const maxDuration = 60

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: { ran?: string; synced?: string; error?: string; q?: string }
}) {
  const season = currentSeason()
  const [counts, runs, syncStatus, playerResults] = await Promise.all([
    getAdminOverviewCounts(),
    getRecentGenerationRuns(10),
    getSyncQueueStatus(SYNC_COMPETITIONS),
    searchPlayerSyncRows(searchParams.q ?? '', season),
  ])

  return (
    <div className="space-y-6">
      {searchParams.ran && (
        <p className="rounded-sm border border-good/30 bg-good/10 px-3 py-2 text-sm text-good">
          Generation cycle ran — see the row below.
        </p>
      )}
      {searchParams.synced && (
        <p className="rounded-sm border border-good/30 bg-good/10 px-3 py-2 text-sm text-good">
          Sync tick ran — see the queue counts below for progress.
        </p>
      )}
      {searchParams.error && (
        <p className="rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-400">
          {searchParams.error}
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
            <h2 className="font-grotesk text-base font-semibold text-ink">Stats sync (football-data.org)</h2>
            <p className="text-xs text-muted/70">
              Goals/appearances/cards are built by processing finished matches one at a time, paced to respect the
              vendor&apos;s rate limit — a long-standing gap (or a fresh deploy) can leave a real multi-day backlog
              below. &ldquo;Pending&rdquo; is how many finished matches still haven&apos;t been read into player
              stats yet.
            </p>
          </div>
          <form action={runSyncNow}>
            <button type="submit" className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
              Run sync now
            </button>
          </form>
        </div>
        <div className="divide-y divide-line text-sm">
          {syncStatus.map((s) => (
            <div key={s.competitionCode} className="flex items-center gap-4 py-2">
              <span className="w-16 shrink-0 font-semibold text-ink">{s.competitionCode}</span>
              <span className="text-muted">{s.total} matches queued</span>
              <span className="text-good">{s.processed} processed</span>
              <span className={s.pending > 0 ? 'text-achievement' : 'text-muted'}>{s.pending} pending</span>
            </div>
          ))}
        </div>

        <form className="mt-4 flex items-center gap-2" action="/admin">
          <input
            type="text"
            name="q"
            defaultValue={searchParams.q ?? ''}
            placeholder="Look up a player's synced stats (e.g. Haaland)"
            className="field-input flex-1 text-sm"
          />
          <button type="submit" className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
            Search
          </button>
        </form>
        {searchParams.q && (
          <div className="mt-3 divide-y divide-line text-sm">
            {playerResults.length === 0 ? (
              <p className="py-3 text-xs text-muted">No synced rows match &ldquo;{searchParams.q}&rdquo; for {season}.</p>
            ) : (
              playerResults.map((p) => (
                <div key={`${p.playerId}-${p.competitionCode}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                  <span className="w-40 shrink-0 text-ink">{p.playerName}</span>
                  <span className="w-12 shrink-0 text-xs text-muted">{p.competitionCode}</span>
                  <span className="text-xs text-muted">{p.teamName ?? 'no team synced'}</span>
                  <span className="text-ink">{p.goals} goals</span>
                  <span className="text-muted">{p.appearances} apps</span>
                  <span className="ml-auto text-xs text-muted/70">
                    {p.updatedAt ? `synced ${new Date(p.updatedAt).toLocaleString()}` : 'never updated'}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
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
