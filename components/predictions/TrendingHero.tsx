import Image from 'next/image'
import Link from 'next/link'
import { MessagesSquare } from 'lucide-react'
import { shortTeamName, type Match, type MatchTeam } from '@/lib/footballData'
import { getDisplayStatus, type PredictionRow, type PredictionParticipation } from '@/lib/predictions'
import ParticipationStatus from './ParticipationStatus'
import ShareButton from './ShareButton'
import VoteButtons from './VoteButtons'

function buildBarOptions(prediction: PredictionRow, participation: PredictionParticipation) {
  const total = participation.totalVotes
  return prediction.options.map((opt) => {
    const votes = participation.tallies.find((t) => t.optionId === opt.id)?.votes ?? 0
    const pct = total > 0 ? Math.round((votes / total) * 100) : 0
    return { label: opt.label, pct, isWinner: prediction.resolvedOptionId === opt.id }
  })
}

function TeamCrest({ team }: { team: MatchTeam }) {
  return (
    <div className="flex flex-col items-center gap-1 sm:gap-2">
      {team.crest ? (
        <Image src={team.crest} alt="" width={56} height={56} className="h-9 w-9 object-contain sm:h-14 sm:w-14" unoptimized />
      ) : (
        <div className="h-9 w-9 rounded-full bg-raised sm:h-14 sm:w-14" />
      )}
      <span className="max-w-[6rem] truncate text-center text-xs font-medium text-ink sm:max-w-[9rem] sm:text-sm">
        {shortTeamName(team)}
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
  path,
  commentCount,
  isTrending,
}: {
  match: Match
  competitionName: string
  prediction: PredictionRow
  participation: PredictionParticipation
  userVoteOptionId: number | null
  isAuthenticated: boolean
  path: string
  commentCount: number
  // Whether this card actually has enough real votes to honestly call it
  // "trending" — a brand-new slate with zero votes still needs a featured
  // spot, but never under a label implying popularity it hasn't earned.
  isTrending: boolean
}) {
  const displayStatus = getDisplayStatus(prediction)
  const isOpen = displayStatus === 'open'
  const href = `/matches/${match.id}`

  return (
    <section className="overflow-hidden rounded-card border border-line bg-panel">
      <div className="bg-raised/60 px-4 py-3 sm:px-6 sm:py-8">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 sm:mb-4 sm:gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-achievement/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-achievement sm:px-3 sm:py-1 sm:text-[11px]">
            {isTrending ? '🔥 Trending' : '⚡ Featured'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-0.5 text-[10px] font-semibold text-accent sm:px-3 sm:py-1 sm:text-[11px]">
            🏆 {competitionName}
          </span>
        </div>
        <div className="flex items-center justify-center gap-4 sm:gap-14">
          <TeamCrest team={match.homeTeam} />
          <span className="font-grotesk text-xs font-bold text-muted/70 sm:text-sm">VS</span>
          <TeamCrest team={match.awayTeam} />
        </div>
      </div>

      <div className="p-3 sm:p-6">
        <Link href={href} className="font-grotesk text-base font-bold text-ink hover:text-accent sm:text-xl">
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

        <div className="mt-2 sm:mt-4">
          <ParticipationStatus totalVotes={participation.totalVotes} options={buildBarOptions(prediction, participation)} />
        </div>

        <div className="mt-2 sm:mt-4">
          <VoteButtons
            predictionId={prediction.id}
            options={prediction.options}
            isOpen={isOpen}
            isAuthenticated={isAuthenticated}
            userVoteOptionId={userVoteOptionId}
            path={path}
          />
          {!isOpen && (
            <Link
              href={href}
              className="mt-2 block w-full rounded-sm bg-accent px-4 py-2.5 text-center text-sm font-semibold text-bg transition hover:opacity-90 sm:py-3"
            >
              View &amp; discuss →
            </Link>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted sm:mt-4 sm:gap-x-4">
          <span className="whitespace-nowrap">{participation.totalVotes} predicted</span>
          <span className="flex items-center gap-1 whitespace-nowrap">
            <MessagesSquare className="h-3.5 w-3.5" /> {commentCount} comments
          </span>
          <ShareButton url={href} title={prediction.title} className="ml-auto whitespace-nowrap" />
          <Link href={href} className="whitespace-nowrap text-accent hover:underline">
            Discuss →
          </Link>
        </div>
      </div>
    </section>
  )
}
