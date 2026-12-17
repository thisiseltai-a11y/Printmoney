import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { footballDataConfigured, getTeam, getTeamMatches } from '@/lib/footballData'
import { currentSeason } from '@/lib/footballDataSync'
import { getTeamPlayerStats } from '@/lib/playerStats'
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

  const { byPlayerId: stats, error: statsError } = await getTeamPlayerStats(team.id, currentSeason())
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
          {statsError ? (
            <FetchError message={statsError} />
          ) : (
            <p className="mb-3 text-xs text-muted/70">
              Goals, appearances and cards aggregated from this season&apos;s matches. A player shows no numbers until
              the sync job has processed one of their matches.
            </p>
          )}
          {team.squad.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Squad list unavailable.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {team.squad.map((p) => {
                const s = stats.get(p.id)
                return (
                  <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                    <Link href={`/compare?ids=${p.id}`} className="text-ink hover:text-accent">
                      {p.name}
                    </Link>
                    <span className="flex items-center gap-3 text-xs text-muted">
                      <span className="w-10 text-right">{p.position ?? '—'}</span>
                      {s ? (
                        <span className="flex gap-2 tabular-nums">
                          <span title="Appearances">{s.appearances} App</span>
                          <span title="Goals" className="font-semibold text-ink">
                            {s.goals} G
                          </span>
                          {(s.yellow_cards > 0 || s.red_cards > 0) && (
                            <span title="Yellow / red cards">
                              {s.yellow_cards}🟨{s.red_cards > 0 ? ` ${s.red_cards}🟥` : ''}
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-muted/50">not synced yet</span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
