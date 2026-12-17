import type { SeasonOverview as SeasonOverviewData } from '@/lib/teamAnalytics'

export default function SeasonOverview({ data }: { data: SeasonOverviewData }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      <div className="rounded-sm bg-good/10 p-3 text-center">
        <p className="text-2xl font-semibold text-good">{data.wins}</p>
        <p className="text-xs text-muted">Wins</p>
      </div>
      <div className="rounded-sm bg-muted/10 p-3 text-center">
        <p className="text-2xl font-semibold text-ink">{data.draws}</p>
        <p className="text-xs text-muted">Draws</p>
      </div>
      <div className="rounded-sm bg-critical/10 p-3 text-center">
        <p className="text-2xl font-semibold text-critical">{data.losses}</p>
        <p className="text-xs text-muted">Losses</p>
      </div>
      <div className="col-span-2 flex flex-col justify-center gap-1.5 rounded-sm border border-line p-3 text-xs sm:col-span-5 sm:grid sm:grid-cols-4 sm:gap-2">
        <div className="flex items-center justify-between sm:flex-col sm:items-start sm:gap-0.5">
          <span className="text-muted">Goals scored</span>
          <span className="font-semibold text-ink">{data.goalsFor}</span>
        </div>
        <div className="flex items-center justify-between sm:flex-col sm:items-start sm:gap-0.5">
          <span className="text-muted">Goals conceded</span>
          <span className="font-semibold text-ink">{data.goalsAgainst}</span>
        </div>
        <div className="flex items-center justify-between sm:flex-col sm:items-start sm:gap-0.5">
          <span className="text-muted">Clean sheets</span>
          <span className="font-semibold text-ink">{data.cleanSheets}</span>
        </div>
        <div className="flex items-center justify-between sm:flex-col sm:items-start sm:gap-0.5">
          <span className="text-muted">Avg. goals / match</span>
          <span className="font-semibold text-ink">{data.avgGoalsFor.toFixed(1)}</span>
        </div>
      </div>
    </div>
  )
}
