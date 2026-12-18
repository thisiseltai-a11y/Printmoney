import Image from 'next/image'
import Link from 'next/link'
import type { PredictionRow, PredictionParticipation } from '@/lib/predictions'
import PercentageBars, { type BarOption } from './PercentageBars'
import ShareButton from './ShareButton'

const MIN_VOTES_FOR_PERCENTAGES = 5

function buildBarOptions(prediction: PredictionRow, participation: PredictionParticipation): BarOption[] {
  const total = participation.totalVotes
  return prediction.options.map((opt) => {
    const votes = participation.tallies.find((t) => t.optionId === opt.id)?.votes ?? 0
    const pct = total > 0 ? Math.round((votes / total) * 100) : 0
    return { label: opt.label, pct, isWinner: prediction.resolvedOptionId === opt.id }
  })
}

// A standalone (non-match) season/player debate — "Will Arsenal win the
// league?", "Will Haaland score 30 goals?" — shown on Discover's "Football
// Debate" rail. Visually distinct from a match PredictionCard: a team
// crest (when the question has a related team) instead of two crests + VS,
// and no inline vote buttons (tap through to vote, same as the hero card).
export default function DebateCard({
  prediction,
  participation,
  team,
  competitionName,
  commentCount,
}: {
  prediction: PredictionRow
  participation: PredictionParticipation
  team: { name: string; crest: string | null } | null
  competitionName: string | null
  commentCount?: number
}) {
  const hasEnoughVotes = participation.totalVotes >= MIN_VOTES_FOR_PERCENTAGES
  const href = `/predictions/${prediction.id}`

  return (
    <div className="rounded-card border border-line bg-panel p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-semibold text-accent">
          💬 Football Debate
        </span>
        {competitionName && (
          <span className="inline-flex items-center gap-1 rounded-full bg-raised px-2.5 py-1 text-[11px] font-semibold text-muted">
            ⚽ {competitionName}
          </span>
        )}
      </div>

      {team && (
        <div className="mb-3 flex justify-center">
          {team.crest ? (
            <Image src={team.crest} alt="" width={48} height={48} className="h-11 w-11 object-contain" unoptimized />
          ) : (
            <div className="h-11 w-11 rounded-full bg-raised" />
          )}
        </div>
      )}

      <Link href={href} className="block text-sm font-semibold text-ink hover:text-accent">
        {prediction.title}
      </Link>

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

      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted">
        <span>{participation.totalVotes} predicted</span>
        {commentCount !== undefined && <span>{commentCount} comments</span>}
        <ShareButton url={href} title={prediction.title} className="ml-auto" />
        <Link href={href} className="text-accent hover:underline">
          View &amp; discuss →
        </Link>
      </div>
    </div>
  )
}
