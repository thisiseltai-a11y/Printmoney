import type { Metadata } from 'next'
import { Trophy, Crown } from 'lucide-react'
import NextArenaCard from '@/components/home/NextArenaCard'
import { SAMPLE_PAST_ARENAS } from '@/lib/sampleData'
import { getArenaCardData, fetchLichessTournamentInfo } from '@/lib/arena'

export const metadata: Metadata = { title: 'Arena: Rokade' }

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-raised text-muted',
  confirmed: 'bg-lime/15 text-lime',
}

export default async function ArenaPage() {
  const arenaCard = await getArenaCardData()
  const standing = arenaCard.isLive && arenaCard.arena ? (await fetchLichessTournamentInfo(arenaCard.arena.lichessId))?.standing : undefined

  return (
    <div className="bg-bg">
      <div className="mx-auto max-w-3xl px-6 pt-10">
        <h1 className="font-grotesk text-3xl font-semibold text-ink">Arena</h1>
        <p className="mt-1 text-sm text-muted">
          {arenaCard.isLive
            ? 'This week’s arena is live right now.'
            : 'No arena is running right now. Here’s the upcoming one.'}
        </p>
      </div>
      <NextArenaCard {...arenaCard} />

      {standing && standing.length > 0 && (
        <section className="mx-auto max-w-3xl px-6 pb-10">
          <h2 className="flex items-center gap-2 font-grotesk text-2xl font-semibold text-ink">
            <Crown className="h-5 w-5 text-lime" />
            Live standings
          </h2>
          <div className="mt-5 overflow-hidden rounded-card border border-line">
            {standing.slice(0, 10).map((row) => (
              <div key={row.rank} className="flex items-center gap-3 border-b border-line px-4 py-3 text-sm last:border-b-0">
                <span className="w-6 font-semibold text-muted">{row.rank}</span>
                <span className="flex-1 truncate font-medium text-ink">{row.name}</span>
                <span className="font-semibold text-lime">{row.score} pts</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-3xl px-6 py-10">
        <h2 className="flex items-center gap-2 font-grotesk text-2xl font-semibold text-ink">
          <Trophy className="h-5 w-5 text-lime" />
          Past results
        </h2>
        <div className="mt-5 overflow-hidden rounded-card border border-line">
          <div className="hidden grid-cols-4 gap-2 border-b border-line bg-raised px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted sm:grid">
            <span>Week</span>
            <span>Winner</span>
            <span>Players</span>
            <span>Prize</span>
          </div>
          {SAMPLE_PAST_ARENAS.map((arena) => (
            <div key={arena.week} className="border-b border-line px-4 py-3 text-sm last:border-b-0">
              {/* Mobile: compact two-line card. Desktop: a proper 4-column row. */}
              <div className="sm:hidden">
                <div className="flex items-center justify-between">
                  <span className="text-muted">{arena.week}</span>
                  <span
                    className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[arena.prizeStatus]}`}
                  >
                    {arena.prizeStatus}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="truncate font-medium text-ink">{arena.winner}</span>
                  <span className="text-xs text-muted">{arena.players} players</span>
                </div>
              </div>
              <div className="hidden sm:grid sm:grid-cols-4 sm:items-center sm:gap-2">
                <span className="text-muted">{arena.week}</span>
                <span className="truncate font-medium text-ink">{arena.winner}</span>
                <span className="text-muted">{arena.players}</span>
                <span
                  className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[arena.prizeStatus]}`}
                >
                  {arena.prizeStatus}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
