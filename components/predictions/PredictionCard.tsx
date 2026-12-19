import Image from 'next/image'
import Link from 'next/link'
import { shortTeamName } from '@/lib/footballData'
import type { PredictionRow, PredictionParticipation } from '@/lib/predictions'
import { getDisplayStatus, shortenMatchOptions } from '@/lib/predictions'
import { LIVE_PROGRESS_LABELS, LIVE_PROGRESS_STYLES, type LiveProgress } from '@/lib/liveProgress'
import VoteButtons from './VoteButtons'
import ParticipationStatus from './ParticipationStatus'
import ShareButton from './ShareButton'
import MatchInsight, { type InsightLine } from './MatchInsight'

function buildBarOptions(options: PredictionRow['options'], participation: PredictionParticipation, resolvedOptionId: number | null) {
  const total = participation.totalVotes
  return options.map((opt) => {
    const votes = participation.tallies.find((t) => t.optionId === opt.id)?.votes ?? 0
    const pct = total > 0 ? Math.round((votes / total) * 100) : 0
    return { label: opt.label, pct, isWinner: resolvedOptionId === opt.id }
  })
}

export interface MatchContext {
  homeTeam: { name: string; shortName?: string | null; crest: string | null }
  awayTeam: { name: string; shortName?: string | null; crest: string | null }
  competitionName: string
  kickoff: string
}

function MatchContextHeader({ context }: { context: MatchContext }) {
  return (
    <div className="mb-1.5 text-xs text-muted">
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-medium text-ink">
        <span className="flex items-center gap-1">
          {context.homeTeam.crest ? (
            <Image src={context.homeTeam.crest} alt="" width={16} height={16} className="h-4 w-4 shrink-0 object-contain" unoptimized />
          ) : null}
          {shortTeamName(context.homeTeam)}
        </span>
        <span className="text-muted/60">vs</span>
        <span className="flex items-center gap-1">
          {context.awayTeam.crest ? (
            <Image src={context.awayTeam.crest} alt="" width={16} height={16} className="h-4 w-4 shrink-0 object-contain" unoptimized />
          ) : null}
          {shortTeamName(context.awayTeam)}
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
  insight,
  liveProgress,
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
  insight?: { lines: InsightLine[]; sampleNote: string } | null
  // Only meaningful while the match is actually live — see
  // lib/liveProgress.ts. Provisional by definition: once the match ends,
  // the real resolvedOptionId/StatusPill above takes over and this is no
  // longer passed in.
  liveProgress?: LiveProgress | null
}) {
  const displayStatus = getDisplayStatus(prediction)
  const isOpen = displayStatus === 'open'
  const shareUrl = href ?? `/predictions/${prediction.id}`
  // Older match-winner rows still have the full team name baked into their
  // option labels (set at creation time) — shorten for display only here,
  // never touching the stored row, so this applies to past and future rows.
  const displayOptions = matchContext
    ? shortenMatchOptions(prediction.options, matchContext.homeTeam, matchContext.awayTeam)
    : prediction.options

  const titleEl = href ? (
    <Link href={href} className="text-sm font-semibold text-ink hover:text-accent">
      {prediction.title}
    </Link>
  ) : (
    <h3 className="text-base font-semibold text-ink">{prediction.title}</h3>
  )

  return (
    <div className={compact ? 'rounded-card border border-line bg-panel p-3 sm:p-4' : ''}>
      {matchContext && <MatchContextHeader context={matchContext} />}

      <div className="flex items-start justify-between gap-2">
        {titleEl}
        <StatusPill displayStatus={displayStatus} />
      </div>

      <div className="mt-2">
        <ParticipationStatus
          totalVotes={participation.totalVotes}
          options={buildBarOptions(displayOptions, participation, prediction.resolvedOptionId)}
        />
      </div>

      <div className="mt-2">
        <VoteButtons
          predictionId={prediction.id}
          options={displayOptions}
          isOpen={isOpen}
          isAuthenticated={isAuthenticated}
          userVoteOptionId={userVoteOptionId}
          path={path}
        />
        {!isOpen && displayStatus !== 'resolved' && displayStatus !== 'voided' && (
          <p className="mt-2 text-xs text-muted">Locked — no more picks until it resolves.</p>
        )}
      </div>

      {liveProgress && (
        <div className="mt-2">
          <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-sm px-2 py-1.5 text-xs ${LIVE_PROGRESS_STYLES[liveProgress.status]}`}>
            <span className="font-semibold">{LIVE_PROGRESS_LABELS[liveProgress.status]}</span>
            <span>{liveProgress.detail}</span>
          </div>
          <p className="mt-1 text-[10px] text-muted/70">Provisional — only the final result counts.</p>
        </div>
      )}

      {insight && <MatchInsight lines={insight.lines} sampleNote={insight.sampleNote} />}

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        {commentCount !== undefined && <span className="whitespace-nowrap">{commentCount} comments</span>}
        <ShareButton url={shareUrl} title={prediction.title} className="ml-auto whitespace-nowrap" />
        {href && (
          <Link href={href} className="whitespace-nowrap text-accent hover:underline">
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
