import { LIVE_PROGRESS_LABELS, LIVE_PROGRESS_STYLES, type LiveProgress } from '@/lib/liveProgress'

export interface LivePredictionTrackerItem {
  id: number
  title: string
  pickedLabel: string
  progress: LiveProgress
}

// Surfaced above the match tabs while the match is live, so a viewer sees
// how their own picks are doing without switching to the Predictions tab.
// Only ever shown for predictions the viewer actually voted on, and only
// while isLive — see LiveMatchView, which builds `items` and controls that.
export default function LivePredictionTracker({ items }: { items: LivePredictionTrackerItem[] }) {
  if (items.length === 0) return null

  return (
    <section className="rounded-card border border-line bg-panel p-3 sm:p-4">
      <h2 className="text-sm font-semibold text-ink">Your live predictions</h2>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-sm bg-raised/50 px-2.5 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-ink">{item.title}</p>
              <p className="text-[11px] text-muted">Your pick: {item.pickedLabel}</p>
            </div>
            <div className="text-right">
              <span className={`inline-block rounded-sm px-2 py-0.5 text-[11px] font-semibold ${LIVE_PROGRESS_STYLES[item.progress.status]}`}>
                {LIVE_PROGRESS_LABELS[item.progress.status]}
              </span>
              <p className="mt-0.5 max-w-[14rem] text-[10px] text-muted/80">{item.progress.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10px] text-muted/70">Provisional — only the final result counts.</p>
    </section>
  )
}
