import Image from 'next/image'
import Link from 'next/link'
import { Flame, MessagesSquare } from 'lucide-react'
import type { Match, MatchTeam } from '@/lib/footballData'
import { getDisplayStatus, type PredictionRow, type PredictionParticipation } from '@/lib/predictions'
import VoteButtons from './VoteButtons'
import PercentageBars, { type BarOption } from './PercentageBars'

const MIN_VOTES_FOR_PERCENTAGES = 5

function buildBarOptions(prediction: PredictionRow, participation: PredictionParticipation): BarOption[] {
  const total = participation.totalVotes
  return prediction.options.map((opt) => {
    const votes = participation.tallies.find((t) => t.optionId === opt.id)?.votes ?? 0
    const pct = total > 0 ? Math.round((votes / total) * 100) : 0
    return { label: opt.label, pct, isWinner: prediction.resolvedOptionId === opt.id }
  })
}

function TeamCrest({ team }: { team: MatchTeam }) {
  return (
    <div className="flex flex-col items-center gap-2">
      {team.crest ? (
        <Image src={team.crest} alt="" width={56} height={56} className="h-12 w-12 object-contain sm:h-14 sm:w-14" unoptimized />
      ) : (
        <div className="h-12 w-12 rounded-full bg-raised sm:h-14 sm:w-14" />
      )}
      <span className="max-w-[7rem] truncate text-center text-xs font-medium text-ink sm:max-w-[9rem] sm:text-sm">
        {team.name}
      </span>
    </div>
  )
}

export default function TrendingHero({
  match,
  competitionName,
  prediction,
  participation,
  userVoteOptionId,
  isAuthenticated,
  commentCount,
}: {
  match: Match
  competitionName: string
  prediction: PredictionRow
  participation: PredictionParticipation
  userVoteOptionId: number | null
  isAuthenticated: boolean
  commentCount: number
}) {
  const displayStatus = getDisplayStatus(prediction)
  const isOpen = displayStatus === 'open'
  const hasEnoughVotes = participation.totalVotes >= MIN_VOTES_FOR_PERCENTAGES
  const href = `/matches/${match.id}`

  return (
    <section className="overflow-hidden rounded-card border border-line bg-panel">
      <div className="relative flex items-center justify-center gap-8 bg-raised/60 px-6 py-6 sm:gap-14 sm:py-8">
        <span className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-full bg-achievement/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-achievement">
          <Flame className="h-3.5 w-3.5" /> Trending prediction
        </span>
        <TeamCrest team={match.homeTeam} />
        <span className="font-grotesk text-sm font-bold text-muted/70">VS</span>
        <TeamCrest team={match.awayTeam} />
      </div>

      <div className="p-5 sm:p-6">
        <Link href={href} className="font-grotesk text-lg font-bold text-ink hover:text-accent sm:text-xl">
          {prediction.title}
        </Link>
        <p className="mt-1 text-xs text-muted">
          {competitionName} · Closes{' '}
          {new Date(prediction.closesAt).toLocaleString([], {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>

        <div className="mt-4">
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
              Only {participation.totalVotes} {participation.totalVotes === 1 ? 'prediction' : 'predictions'} so far —
              too few to show percentages yet.
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs text-muted">
            <span>{participation.totalVotes} predictions</span>
            <span className="flex items-center gap-1">
              <MessagesSquare className="h-3.5 w-3.5" /> {commentCount} comments
            </span>
          </div>
          {isOpen ? (
            <VoteButtons
              predictionId={prediction.id}
              options={prediction.options}
              isOpen={isOpen}
              isAuthenticated={isAuthenticated}
              userVoteOptionId={userVoteOptionId}
              path="/"
            />
          ) : (
            <Link href={href} className="text-xs font-medium text-accent hover:underline">
              View &amp; discuss →
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}
