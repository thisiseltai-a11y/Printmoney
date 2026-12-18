import Image from 'next/image'
import Link from 'next/link'
import { shortTeamName } from '@/lib/footballData'
import { getDisplayStatus, type PredictionRow, type PredictionParticipation } from '@/lib/predictions'
import ParticipationStatus from './ParticipationStatus'
import VoteButtons from './VoteButtons'
import ShareButton from './ShareButton'

function buildBarOptions(prediction: PredictionRow, participation: PredictionParticipation) {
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
// crest (when the question has a related team) instead of two crests + VS.
// Supports direct voting, same as any other card, so a visitor never has to
// tap through just to back their take.
export default function DebateCard({
  prediction,
  participation,
  userVoteOptionId,
  isAuthenticated,
  path,
  team,
  competitionName,
  commentCount,
}: {
  prediction: PredictionRow
  participation: PredictionParticipation
  userVoteOptionId: number | null
  isAuthenticated: boolean
  path: string
  team: { name: string; shortName?: string | null; crest: string | null } | null
  competitionName: string | null
  commentCount?: number
}) {
  const displayStatus = getDisplayStatus(prediction)
  const isOpen = displayStatus === 'open'
  const href = `/predictions/${prediction.id}`

  return (
    <div className="rounded-card border border-line bg-panel p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-semibold text-accent">
          💬 Debate
        </span>
        {competitionName && (
          <span className="inline-flex items-center gap-1 rounded-full bg-raised px-2.5 py-1 text-[11px] font-semibold text-muted">
            ⚽ {competitionName}
          </span>
        )}
      </div>

      {team && (
        <div className="mb-2 flex items-center justify-center gap-1.5">
          {team.crest ? (
            <Image src={team.crest} alt="" width={32} height={32} className="h-7 w-7 object-contain" unoptimized />
          ) : (
            <div className="h-7 w-7 rounded-full bg-raised" />
          )}
          <span className="text-xs font-medium text-muted">{shortTeamName(team)}</span>
        </div>
      )}

      <Link href={href} className="block text-sm font-semibold text-ink hover:text-accent">
        {prediction.title}
      </Link>

      <div className="mt-2">
        <ParticipationStatus totalVotes={participation.totalVotes} options={buildBarOptions(prediction, participation)} />
      </div>

      <div className="mt-2">
        <VoteButtons
          predictionId={prediction.id}
          options={prediction.options}
          isOpen={isOpen}
          isAuthenticated={isAuthenticated}
          userVoteOptionId={userVoteOptionId}
          path={path}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        <span className="whitespace-nowrap">{participation.totalVotes} predicted</span>
        {commentCount !== undefined && <span className="whitespace-nowrap">{commentCount} comments</span>}
        <ShareButton url={href} title={prediction.title} className="ml-auto whitespace-nowrap" />
        <Link href={href} className="whitespace-nowrap text-accent hover:underline">
          Discuss →
        </Link>
      </div>
    </div>
  )
}
