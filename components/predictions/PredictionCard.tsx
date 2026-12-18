import Image from 'next/image'
import Link from 'next/link'
import type { PredictionRow, PredictionParticipation } from '@/lib/predictions'
import { getDisplayStatus } from '@/lib/predictions'
import VoteButtons from './VoteButtons'
import PercentageBars, { type BarOption } from './PercentageBars'
import ShareButton from './ShareButton'

function buildBarOptions(prediction: PredictionRow, participation: PredictionParticipation): BarOption[] {
  const total = participation.totalVotes
  return prediction.options.map((opt) => {
    const votes = participation.tallies.find((t) => t.optionId === opt.id)?.votes ?? 0
    const pct = total > 0 ? Math.round((votes / total) * 100) : 0
    return { label: opt.label, pct, isWinner: prediction.resolvedOptionId === opt.id }
  })
}

const MIN_VOTES_FOR_PERCENTAGES = 5

export interface MatchContext {
  homeTeam: { name: string; crest: string | null }
  awayTeam: { name: string; crest: string | null }
  competitionName: string
  kickoff: string
}

function MatchContextHeader({ context }: { context: MatchContext }) {
  return (
    <div className="mb-2 text-xs text-muted">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium text-ink">
        <span className="flex items-center gap-1">
          {context.homeTeam.crest ? (
            <Image src={context.homeTeam.crest} alt="" width={16} height={16} className="h-4 w-4 shrink-0 object-contain" unoptimized />
          ) : null}
          {context.homeTeam.name}
        </span>
        <span className="text-muted/60">vs</span>
        <span className="flex items-center gap-1">
          {context.awayTeam.crest ? (
            <Image src={context.awayTeam.crest} alt="" width={16} height={16} className="h-4 w-4 shrink-0 object-contain" unoptimized />
          ) : null}
          {context.awayTeam.name}
        </span>
      </div>
      <div className="mt-0.5 flex min-w-0 items-center gap-2">
        <span className="min-w-0 truncate">{context.competitionName}</span>
        <span className="shrink-0 text-muted/50">·</span>
        <span className="shrink-0">
          {new Date(context.kickoff).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </div>
  )
}

export default function PredictionCard({
  prediction,
  participation,
  userVoteOptionId,
  isAuthenticated,
  path,
  href,
  commentCount,
  compact = false,
  matchContext,
}: {
  prediction: PredictionRow
  participation: PredictionParticipation
  userVoteOptionId: number | null
  isAuthenticated: boolean
  path: string
  href?: string
  commentCount?: number
  compact?: boolean
  matchContext?: MatchContext
}) {
  const displayStatus = getDisplayStatus(prediction)
  const isOpen = displayStatus === 'open'
  const hasEnoughVotes = participation.totalVotes >= MIN_VOTES_FOR_PERCENTAGES
  const shareUrl = href ?? `/predictions/${prediction.id}`

  const titleEl = href ? (
    <Link href={href} className="text-sm font-semibold text-ink hover:text-accent">
      {prediction.title}
    </Link>
  ) : (
    <h3 className="text-base font-semibold text-ink">{prediction.title}</h3>
  )

  return (
    <div className={compact ? 'rounded-card border border-line bg-panel p-4' : ''}>
      {matchContext && <MatchContextHeader context={matchContext} />}

      <div className="flex items-start justify-between gap-2">
        {titleEl}
        <StatusPill displayStatus={displayStatus} />
      </div>

      <div className="mt-3">
        {participation.totalVotes === 0 ? (
          <p className="rounded-sm border border-line bg-raised px-3 py-2 text-xs text-muted">
            Be the first to make a prediction.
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
        <ShareButton url={shareUrl} title={prediction.title} className="ml-auto" />
        {href && (
          <Link href={href} className="text-accent hover:underline">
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
