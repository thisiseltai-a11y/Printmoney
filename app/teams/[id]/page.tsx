import Image from 'next/image'
import { notFound } from 'next/navigation'
import { footballDataConfigured, getTeam, getTeamMatches } from '@/lib/footballData'
import { getCurrentUser } from '@/lib/supabase/server'
import { isTeamWatched } from '@/lib/watchlist'
import ConnectDataNotice from '@/components/ConnectDataNotice'
import FetchError from '@/components/football/FetchError'
import MatchRow from '@/components/football/MatchRow'
import WatchlistButton from '@/components/football/WatchlistButton'

export default async function TeamPage({ params }: { params: { id: string } }) {
  if (!footballDataConfigured()) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <ConnectDataNotice />
      </div>
    )
  }

  const [{ team, error: teamError }, { rows: matches, error: matchesError }, user] = await Promise.all([
    getTeam(params.id),
    getTeamMatches(params.id),
    getCurrentUser(),
  ])
  if (!team) {
    if (teamError) {
      return (
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <FetchError message={teamError} />
        </div>
      )
    }
    notFound()
  }

  const watched = user ? await isTeamWatched(user.id, team.id) : false

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-4">
        {team.crest ? (
          <Image src={team.crest} alt="" width={56} height={56} className="h-14 w-14 object-contain" unoptimized />
        ) : (
          <div className="h-14 w-14 rounded-full bg-raised" />
        )}
        <div className="flex-1">
          <h1 className="font-grotesk text-2xl font-semibold text-ink">{team.name}</h1>
          <p className="text-sm text-muted">
            {team.venue ?? 'Venue unknown'}
            {team.founded ? ` · Founded ${team.founded}` : ''}
          </p>
        </div>
        {user && <WatchlistButton teamId={team.id} teamName={team.name} teamCrest={team.crest} initialWatched={watched} />}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-card border border-line bg-panel p-5">
          <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Recent & upcoming</h2>
          {matchesError ? (
            <FetchError message={matchesError} />
          ) : matches.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No fixtures to show right now.</p>
          ) : (
            <div className="divide-y divide-line">
              {matches.map((m) => (
                <MatchRow key={m.id} match={m} />
              ))}
            </div>
          )}
        </section>

        <section className="rounded-card border border-line bg-panel p-5">
          <h2 className="mb-4 font-grotesk text-lg font-semibold text-ink">Squad</h2>
          <p className="mb-3 text-xs text-muted/70">
            Name and position only — football-data.org&apos;s free tier doesn&apos;t include per-player stats.
          </p>
          {team.squad.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Squad list unavailable.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {team.squad.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-ink">{p.name}</span>
                  <span className="text-xs text-muted">{p.position ?? '—'}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
