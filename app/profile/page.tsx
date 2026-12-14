import type { Metadata } from 'next'
import Link from 'next/link'
import { Trophy, Users, DollarSign } from 'lucide-react'
import Avatar from '@/components/Avatar'
import { getCurrentPlayer } from '@/lib/session'
import { fetchLichessProfile } from '@/lib/lichess'
import { getPuzzleStreak } from '@/lib/puzzleProgress'
import { getPlayerArenaStats, getPlayerRecentResults, getPlayerPrizeHistory } from '@/lib/results'
import { getPlayerTeam } from '@/lib/teams'

export const metadata: Metadata = { title: 'Your profile: Rokade' }

export default async function ProfilePage() {
  const player = await getCurrentPlayer()

  if (!player) {
    return (
      <div className="mx-auto w-full max-w-sm px-6 py-20 text-center">
        <h1 className="font-grotesk text-3xl font-semibold tracking-tight text-ink">You&apos;re not logged in</h1>
        <a
          href="/api/auth/lichess/login?next=/profile"
          className="mt-6 inline-block rounded-sm bg-lime px-5 py-3 text-sm font-semibold text-bg transition hover:opacity-90"
        >
          Log in with Lichess
        </a>
      </div>
    )
  }

  const [profile, puzzleStreak, arenaStats, recentResults, team, prizeHistory] = await Promise.all([
    fetchLichessProfile(player.lichess_username),
    getPuzzleStreak(player.id),
    getPlayerArenaStats(player.lichess_username),
    getPlayerRecentResults(player.lichess_username),
    getPlayerTeam(player.id),
    getPlayerPrizeHistory(player.lichess_username),
  ])
  const memberSince = new Date(player.created_at).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
  })

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <div className="flex items-center gap-4">
        <Avatar username={player.lichess_username} size={56} />
        <div>
          <h1 className="font-grotesk text-2xl font-semibold text-ink">{player.lichess_username}</h1>
          <p className="text-sm text-muted">Member since {memberSince}</p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-card border border-line bg-panel p-4 text-center">
          <p className="font-grotesk text-xl font-bold text-lime">{profile?.blitzRating ?? 'N/A'}</p>
          <p className="mt-1 text-xs text-muted">Blitz rating</p>
        </div>
        <div className="rounded-card border border-line bg-panel p-4 text-center">
          <p className="font-grotesk text-xl font-bold text-ink">{arenaStats.arenasPlayed}</p>
          <p className="mt-1 text-xs text-muted">Arenas played</p>
        </div>
        <div className="rounded-card border border-line bg-panel p-4 text-center">
          <p className="font-grotesk text-xl font-bold text-ink">{arenaStats.bestFinish ?? 'N/A'}</p>
          <p className="mt-1 text-xs text-muted">Best finish</p>
        </div>
        <div className="rounded-card border border-line bg-panel p-4 text-center">
          <p className="font-grotesk text-xl font-bold text-ink">{profile?.gamesPlayed ?? 'N/A'}</p>
          <p className="mt-1 text-xs text-muted">Lichess games</p>
        </div>
        <div className="rounded-card border border-line bg-panel p-4 text-center">
          <p className="font-grotesk text-xl font-bold text-lime">{puzzleStreak}</p>
          <p className="mt-1 text-xs text-muted">Puzzle streak</p>
        </div>
      </div>

      <div className="mt-8 rounded-card border border-line bg-panel p-5">
        <h2 className="flex items-center gap-2 font-grotesk font-semibold text-ink">
          <Users className="h-4 w-4 text-lime" />
          Team
        </h2>
        {team ? (
          <p className="mt-2 text-sm text-muted">
            On{' '}
            <Link href={`/teams/${team.slug}`} className="font-medium text-lime hover:opacity-80">
              {team.name}
            </Link>
            .
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">
            Not on a team yet.{' '}
            <Link href="/teams" className="font-medium text-lime hover:opacity-80">
              Create or join one
            </Link>
            .
          </p>
        )}
      </div>

      <div className="mt-4 rounded-card border border-line bg-panel p-5">
        <h2 className="flex items-center gap-2 font-grotesk font-semibold text-ink">
          <Trophy className="h-4 w-4 text-lime" />
          Past results
        </h2>
        {recentResults.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No arenas recorded yet. Play this week&apos;s arena to show up here.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {recentResults.map((r, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span className="text-muted">{r.week}</span>
                <span className="font-medium text-ink">
                  Rank {r.rank} of {r.players}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 rounded-card border border-line bg-panel p-5">
        <h2 className="flex items-center gap-2 font-grotesk font-semibold text-ink">
          <DollarSign className="h-4 w-4 text-lime" />
          Prize history
        </h2>
        {prizeHistory.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No prizes yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {prizeHistory.map((p, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span className="text-muted">{p.week}</span>
                <span className="font-medium text-ink">
                  ${p.amount} · <span className="capitalize">{p.status}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
