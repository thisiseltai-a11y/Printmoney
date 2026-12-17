import Image from 'next/image'
import { notFound } from 'next/navigation'
import { footballDataConfigured, getMatch } from '@/lib/footballData'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import FetchError from '@/components/football/FetchError'

const LIVE_STATUSES = new Set(['IN_PLAY', 'PAUSED'])

export default async function MatchPage({ params }: { params: { id: string } }) {
  if (!footballDataConfigured()) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <ConnectDataNotice />
      </div>
    )
  }

  const { match, error } = await getMatch(params.id)
  if (!match) {
    if (error) {
      return (
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
          <FetchError message={error} />
        </div>
      )
    }
    notFound()
  }

  const isLive = LIVE_STATUSES.has(match.status)
  const isFinished = match.status === 'FINISHED'
  const hasScore = match.score.fullTime.home !== null

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      {match.competition && <p className="text-center text-sm text-muted">{match.competition.name}</p>}
      <div className="mt-4 flex items-center justify-center gap-6 rounded-card border border-line bg-panel p-8">
        <div className="flex flex-1 flex-col items-center gap-3">
          {match.homeTeam.crest ? (
            <Image src={match.homeTeam.crest} alt="" width={56} height={56} className="h-14 w-14 object-contain" unoptimized />
          ) : (
            <div className="h-14 w-14 rounded-full bg-raised" />
          )}
          <span className="text-center text-sm font-medium text-ink">{match.homeTeam.name}</span>
        </div>

        <div className="flex flex-col items-center">
          {hasScore ? (
            <span className={`text-3xl font-bold ${isLive ? 'text-accent' : 'text-ink'}`}>
              {match.score.fullTime.home} – {match.score.fullTime.away}
            </span>
          ) : (
            <span className="text-lg font-semibold text-ink">
              {new Date(match.utcDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
            </span>
          )}
          <span className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted">
            {isLive ? <span className="text-accent">Live</span> : isFinished ? 'Full time' : match.status}
          </span>
        </div>

        <div className="flex flex-1 flex-col items-center gap-3">
          {match.awayTeam.crest ? (
            <Image src={match.awayTeam.crest} alt="" width={56} height={56} className="h-14 w-14 object-contain" unoptimized />
          ) : (
            <div className="h-14 w-14 rounded-full bg-raised" />
          )}
          <span className="text-center text-sm font-medium text-ink">{match.awayTeam.name}</span>
        </div>
      </div>
    </div>
  )
}
