import Image from 'next/image'
import Link from 'next/link'
import { MessagesSquare } from 'lucide-react'
import type { Match, MatchTeam } from '@/lib/footballData'
import { getDisplayStatus, type PredictionRow, type PredictionParticipation } from '@/lib/predictions'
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
  isTrending,
}: {
  match: Match
  competitionName: string
  prediction: PredictionRow
  participation: PredictionParticipation
  userVoteOptionId: number | null
  isAuthenticated: boolean
  commentCount: number
  // Whether this card actually has enough real votes to honestly call it
  // "trending" — a brand-new slate with zero votes still needs a featured
  // spot, but never under a label implying popularity it hasn't earned.
  isTrending: boolean
}) {
  const displayStatus = getDisplayStatus(prediction)
  const isOpen = displayStatus === 'open'
  const hasEnoughVotes = participation.totalVotes >= MIN_VOTES_FOR_PERCENTAGES
  const href = `/matches/${match.id}`

  return (
    <section className="overflow-hidden rounded-card border border-line bg-panel">
      <div className="bg-raised/60 px-6 py-6 sm:py-8">
        <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-achievement/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-achievement">
            {isTrending ? '🔥 Trending Prediction' : '⚡ Featured Match'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1 text-[11px] font-semibold text-accent">
            🏆 {competitionName}
          </span>
        </div>
        <div className="flex items-center justify-center gap-8 sm:gap-14">
          <TeamCrest team={match.homeTeam} />
          <span className="font-grotesk text-sm font-bold text-muted/70">VS</span>
          <TeamCrest team={match.awayTeam} />
        </div>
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
              Be the first to make a prediction.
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

        <div className="mt-4 flex items-center gap-4 text-xs text-muted">
          <span>{participation.totalVotes} predicted</span>
          <span className="flex items-center gap-1">
            <MessagesSquare className="h-3.5 w-3.5" /> {commentCount} comments
          </span>
          <ShareButton url={href} title={prediction.title} className="ml-auto" />
        </div>

        <Link
          href={href}
          className="mt-4 block w-full rounded-sm bg-accent px-4 py-3 text-center text-sm font-semibold text-bg transition hover:opacity-90"
        >
          {isOpen ? 'Make Your Prediction →' : 'View & discuss →'}
        </Link>
      </div>
    </section>
  )
}
