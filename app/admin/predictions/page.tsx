import Link from 'next/link'
import { listAdminPredictions, getAdminPredictionOptions } from '@/lib/adminDashboard'
import { createManualPrediction, toggleFeatured, voidPrediction, resolveExceptionalCase } from '../actions'

export const dynamic = 'force-dynamic'

const STATUS_FILTERS = ['', 'open', 'awaiting_resolution', 'resolved', 'voided']
const CATEGORY_FILTERS = ['', 'topic', 'player', 'season', 'match']

export default async function AdminPredictionsPage({
  searchParams,
}: {
  searchParams: { status?: string; category?: string; error?: string; created?: string; voided?: string; resolved?: string }
}) {
  const status = searchParams.status ?? ''
  const category = searchParams.category ?? ''
  const rows = await listAdminPredictions({ status: status || undefined, category: category || undefined }, 100)

  const exceptional = rows.filter((r) => r.status === 'awaiting_resolution')
  const exceptionalOptions = new Map(
    await Promise.all(exceptional.map(async (r) => [r.id, await getAdminPredictionOptions(r.id)] as const))
  )

  return (
    <div className="space-y-6">
      {searchParams.created && <Banner kind="good">Prediction created.</Banner>}
      {searchParams.voided && <Banner kind="good">Prediction voided.</Banner>}
      {searchParams.resolved && <Banner kind="good">Prediction resolved.</Banner>}
      {searchParams.error && <Banner kind="bad">{searchParams.error}</Banner>}

      <section className="rounded-card border border-line bg-panel p-5">
        <h2 className="font-grotesk text-base font-semibold text-ink">Create a prediction manually</h2>
        <form action={createManualPrediction} className="mt-3 grid gap-3">
          <input name="title" required placeholder="e.g. Will Man City sign a new striker in January?" className="field-input" />
          <textarea name="description" placeholder="Optional extra context shown on the prediction page" className="field-input" rows={2} />
          <textarea
            name="resolutionCriteria"
            required
            placeholder="How and when this will be resolved — be specific"
            className="field-input"
            rows={2}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <select name="category" className="field-input" defaultValue="topic">
              <option value="topic">Topic / debate</option>
              <option value="player">Player</option>
              <option value="season">Season</option>
            </select>
            <input name="competitionCode" placeholder="Competition code (optional, e.g. PL)" className="field-input" />
            <input name="closesAt" type="datetime-local" className="field-input" />
          </div>
          <input name="options" required placeholder="Options, comma-separated — e.g. Yes, No" className="field-input" />
          <button type="submit" className="w-fit rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-bg hover:opacity-90">
            Create
          </button>
        </form>
      </section>

      {exceptional.length > 0 && (
        <section className="rounded-card border border-achievement/40 bg-achievement/5 p-5">
          <h2 className="font-grotesk text-base font-semibold text-ink">Needs your review ({exceptional.length})</h2>
          <p className="mt-1 text-xs text-muted">
            The engine couldn&apos;t confidently resolve these from current data — pick the correct outcome.
          </p>
          <div className="mt-3 space-y-3">
            {exceptional.map((r) => (
              <div key={r.id} className="rounded-sm border border-line bg-panel p-3">
                <p className="text-sm text-ink">{r.title}</p>
                <form action={resolveExceptionalCase} className="mt-2 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <select name="optionId" className="field-input w-auto text-sm" required>
                    {(exceptionalOptions.get(r.id) ?? []).map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
                    Resolve as this
                  </button>
                </form>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-card border border-line bg-panel p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted">Status:</span>
          {STATUS_FILTERS.map((s) => (
            <Link
              key={s || 'all'}
              href={`/admin/predictions?${new URLSearchParams({ ...(s && { status: s }), ...(category && { category }) }).toString()}`}
              className={`rounded-full border px-2.5 py-1 ${status === s ? 'border-accent bg-accent/15 text-accent' : 'border-line text-muted hover:text-ink'}`}
            >
              {s || 'All'}
            </Link>
          ))}
          <span className="ml-3 text-muted">Category:</span>
          {CATEGORY_FILTERS.map((c) => (
            <Link
              key={c || 'all'}
              href={`/admin/predictions?${new URLSearchParams({ ...(status && { status }), ...(c && { category: c }) }).toString()}`}
              className={`rounded-full border px-2.5 py-1 ${category === c ? 'border-accent bg-accent/15 text-accent' : 'border-line text-muted hover:text-ink'}`}
            >
              {c || 'All'}
            </Link>
          ))}
        </div>

        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No predictions match this filter.</p>
        ) : (
          <div className="divide-y divide-line text-sm">
            {rows.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <Link href={`/predictions/${r.id}`} className="flex-1 truncate text-ink hover:text-accent">
                  {r.title}
                </Link>
                <span className="shrink-0 rounded-sm border border-line px-2 py-0.5 text-[11px] text-muted">{r.status}</span>
                <span className="shrink-0 text-[11px] text-muted/70">{r.source}</span>
                {r.status !== 'voided' && (
                  <>
                    <form action={toggleFeatured}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="next" value={(!r.featured).toString()} />
                      <button type="submit" className="shrink-0 text-xs font-medium text-accent hover:underline">
                        {r.featured ? 'Unfeature' : 'Feature'}
                      </button>
                    </form>
                    {r.status !== 'resolved' && (
                      <form action={voidPrediction}>
                        <input type="hidden" name="id" value={r.id} />
                        <button type="submit" className="shrink-0 text-xs font-medium text-red-400 hover:underline">
                          Void
                        </button>
                      </form>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function Banner({ kind, children }: { kind: 'good' | 'bad'; children: React.ReactNode }) {
  const styles = kind === 'good' ? 'border-good/30 bg-good/10 text-good' : 'border-red-400/30 bg-red-400/10 text-red-400'
  return <p className={`rounded-sm border px-3 py-2 text-sm ${styles}`}>{children}</p>
}
