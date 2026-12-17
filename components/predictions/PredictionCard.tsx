import Link from 'next/link'
import type { PredictionRow, PredictionParticipation } from '@/lib/predictions'
import { getDisplayStatus } from '@/lib/predictions'
import VoteButtons from './VoteButtons'
import PercentageBars, { type BarOption } from './PercentageBars'

function buildBarOptions(prediction: PredictionRow, participation: PredictionParticipation): BarOption[] {
  const total = participation.totalVotes
  return prediction.options.map((opt) => {
    const votes = participation.tallies.find((t) => t.optionId === opt.id)?.votes ?? 0
    const pct = total > 0 ? Math.round((votes / total) * 100) : 0
    return { label: opt.label, pct, isWinner: prediction.resolvedOptionId === opt.id }
  })
}

const MIN_VOTES_FOR_PERCENTAGES = 5

export default function PredictionCard({
  prediction,
  participation,
  userVoteOptionId,
  isAuthenticated,
  path,
  href,
  commentCount,
  compact = false,
}: {
  prediction: PredictionRow
  participation: PredictionParticipation
  userVoteOptionId: number | null
  isAuthenticated: boolean
  path: string
  href?: string
  commentCount?: number
  compact?: boolean
}) {
  const displayStatus = getDisplayStatus(prediction)
  const isOpen = displayStatus === 'open'
  const hasEnoughVotes = participation.totalVotes >= MIN_VOTES_FOR_PERCENTAGES

  const titleEl = href ? (
    <Link href={href} className="text-sm font-semibold text-ink hover:text-accent">
      {prediction.title}
    </Link>
  ) : (
    <h3 className="text-base font-semibold text-ink">{prediction.title}</h3>
  )

  return (
    <div className={compact ? 'rounded-card border border-line bg-panel p-4' : ''}>
      <div className="flex items-start justify-between gap-2">
        {titleEl}
        <StatusPill displayStatus={displayStatus} />
      </div>

      <div className="mt-3">
        {participation.totalVotes === 0 ? (
          <p className="rounded-sm border border-line bg-raised px-3 py-2 text-xs text-muted">
            Be the first to share your prediction.
          </p>
        ) : hasEnoughVotes ? (
          <PercentageBars
            options={buildBarOptions(prediction, participation)}
            caption={`${participation.totalVotes} community ${participation.totalVotes === 1 ? 'prediction' : 'predictions'} — not betting odds`}
          />
        ) : (
          <p className="text-xs text-muted">
            Only {participation.totalVotes} {participation.totalVotes === 1 ? 'prediction' : 'predictions'} so far — too
            few to show percentages yet.
          </p>
        )}
      </div>

      <div className="mt-3">
        <VoteButtons
          predictionId={prediction.id}
          options={prediction.options}
          isOpen={isOpen}
          isAuthenticated={isAuthenticated}
          userVoteOptionId={userVoteOptionId}
          path={path}
        />
        {!isOpen && displayStatus !== 'resolved' && displayStatus !== 'voided' && (
          <p className="mt-2 text-xs text-muted">Locked — no more picks until it resolves.</p>
        )}
      </div>

      <div className="mt-3 flex items-center gap-3 text-xs text-muted">
        {commentCount !== undefined && <span>{commentCount} comments</span>}
        {href && (
          <Link href={href} className="ml-auto text-accent hover:underline">
            View &amp; discuss →
          </Link>
        )}
      </div>
    </div>
  )
}

function StatusPill({ displayStatus }: { displayStatus: string }) {
  const styles: Record<string, string> = {
    open: 'bg-accent/15 text-accent',
    scheduled: 'bg-muted/15 text-muted',
    locked: 'bg-achievement/15 text-achievement',
    awaiting_resolution: 'bg-achievement/15 text-achievement',
    resolved: 'bg-good/15 text-good',
    voided: 'bg-muted/15 text-muted',
  }
  const labels: Record<string, string> = {
    open: 'Open',
    scheduled: 'Scheduled',
    locked: 'Locked',
    awaiting_resolution: 'Awaiting result',
    resolved: 'Resolved',
    voided: 'Voided',
  }
  return (
    <span className={`shrink-0 rounded-sm px-2 py-0.5 text-[11px] font-semibold ${styles[displayStatus] ?? ''}`}>
      {labels[displayStatus] ?? displayStatus}
    </span>
  )
}
