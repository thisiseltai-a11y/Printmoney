import { getTemplateConfigs } from '@/lib/predictionGeneration'
import { setTemplateEnabled, updateTemplateConfig } from '../actions'

export const dynamic = 'force-dynamic'

export default async function AdminTemplatesPage({ searchParams }: { searchParams: { error?: string; updated?: string } }) {
  const configs = await getTemplateConfigs()

  return (
    <div className="space-y-4">
      {searchParams.updated && (
        <p className="rounded-sm border border-good/30 bg-good/10 px-3 py-2 text-sm text-good">Template updated.</p>
      )}
      {searchParams.error && (
        <p className="rounded-sm border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-400">{searchParams.error}</p>
      )}

      <p className="text-sm text-muted">
        Enable or disable each generation template, and tune how many candidates a run can publish and how high their
        relevance score must be. The daily schedule itself is a Vercel project setting, not something this page
        changes — use &quot;Run now&quot; on the Overview tab for an out of schedule refresh.
      </p>

      <div className="space-y-3">
        {Array.from(configs.values()).map((t) => (
          <div key={t.key} className="rounded-card border border-line bg-panel p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">{t.label}</p>
                <p className="text-xs text-muted/70">
                  {t.key} · {t.category}
                </p>
              </div>
              <form action={setTemplateEnabled}>
                <input type="hidden" name="key" value={t.key} />
                <input type="hidden" name="enabled" value={(!t.enabled).toString()} />
                <button
                  type="submit"
                  className={`rounded-sm border px-3 py-1.5 text-xs font-medium ${
                    t.enabled ? 'border-good/40 text-good' : 'border-line text-muted'
                  }`}
                >
                  {t.enabled ? 'Enabled' : 'Disabled'}
                </button>
              </form>
            </div>

            <form action={updateTemplateConfig} className="mt-3 flex flex-wrap items-end gap-3">
              <input type="hidden" name="key" value={t.key} />
              <label className="text-xs text-muted">
                Max per run
                <input
                  name="maxPerRun"
                  type="number"
                  min={1}
                  max={50}
                  defaultValue={t.maxPerRun}
                  className="field-input mt-1 block w-24 text-sm"
                />
              </label>
              <label className="text-xs text-muted">
                Min score (0–1)
                <input
                  name="minScore"
                  type="number"
                  min={0}
                  max={1}
                  step={0.05}
                  defaultValue={t.minScore}
                  className="field-input mt-1 block w-24 text-sm"
                />
              </label>
              <button type="submit" className="rounded-sm border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent/50">
                Save
              </button>
            </form>
          </div>
        ))}
      </div>
    </div>
  )
}
