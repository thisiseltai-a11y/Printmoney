import type { Metadata } from 'next'
import { Trophy, Crown } from 'lucide-react'
import NextArenaCard from '@/components/home/NextArenaCard'
import { getArenaCardData, fetchLichessTournamentInfo } from '@/lib/arena'
import { getPastArenas } from '@/lib/results'
import { PRIZE_PENDING_REVIEW_DAYS } from '@/config/site'

export const metadata: Metadata = { title: 'Arena: Rokade' }

const PRIZE_STATUS_STYLE: Record<string, string> = {
  pending: 'bg-raised text-muted',
  confirmed: 'bg-lime/15 text-lime',
  paid: 'bg-lime text-bg',
}

export default async function ArenaPage() {
  const [arenaCard, pastArenas] = await Promise.all([getArenaCardData(), getPastArenas()])
  // Same URL + options as the fetch inside getArenaCardData(), so Next dedupes this
  // into the same request rather than hitting Lichess twice.
  const standing = arenaCard.arena ? (await fetchLichessTournamentInfo(arenaCard.arena.lichessId))?.standing : undefined

  return (
    <div className="bg-bg">
      <div className="mx-auto max-w-3xl px-6 pt-10">
        <h1 className="font-grotesk text-3xl font-semibold text-ink">Arena</h1>
        <p className="mt-1 text-sm text-muted">
          {arenaCard.isLive
            ? 'This week’s arena is live right now.'
            : 'No arena is running right now. Here’s the upcoming one.'}
        </p>
        {!arenaCard.isLive && (
          <p className="mt-1 text-sm">
            <a href="/puzzle" className="font-semibold text-lime hover:underline">
              Warm up with today&apos;s puzzle →
            </a>
          </p>
        )}
      </div>
      <NextArenaCard {...arenaCard} />

      {arenaCard.arena && (
        <section className="mx-auto max-w-3xl px-6 pb-10">
          <h2 className="flex items-center gap-2 font-grotesk text-2xl font-semibold text-ink">
            <Crown className="h-5 w-5 text-lime" />
            {arenaCard.isLive ? 'Live standings' : "Who's joined"}
          </h2>
          {standing && standing.length > 0 ? (
            <div className="mt-5 overflow-hidden rounded-card border border-line">
              {standing.slice(0, 10).map((row) => (
                <div key={row.rank} className="flex items-center gap-3 border-b border-line px-4 py-3 text-sm last:border-b-0">
                  <span className="w-6 font-semibold text-muted">{row.rank}</span>
                  <span className="flex-1 truncate font-medium text-ink">{row.name}</span>
                  <span className="text-xs text-muted">{row.rating}{row.provisional && '?'}</span>
                  {arenaCard.isLive && <span className="font-semibold text-lime">{row.score} pts</span>}
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-5 text-sm text-muted">Nobody&apos;s joined yet — be the first.</p>
          )}
        </section>
      )}

      <section className="mx-auto max-w-3xl px-6 py-10">
        <h2 className="flex items-center gap-2 font-grotesk text-2xl font-semibold text-ink">
          <Trophy className="h-5 w-5 text-lime" />
          Past results
        </h2>
        {pastArenas.length === 0 ? (
          <p className="mt-5 text-sm text-muted">No finished arenas yet. Check back after this week&apos;s arena.</p>
        ) : (
          <div className="mt-5 overflow-hidden rounded-card border border-line">
            <div className="hidden grid-cols-4 gap-2 border-b border-line bg-raised px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted sm:grid">
              <span>Week</span>
              <span>Winner</span>
              <span>Players</span>
              <span>Prize</span>
            </div>
            {pastArenas.map((arena) => (
              <a
                key={arena.lichessId}
                href={`https://lichess.org/tournament/${arena.lichessId}`}
                target="_blank"
                rel="noreferrer"
                className="block border-b border-line px-4 py-3 text-sm last:border-b-0 hover:bg-raised"
              >
                {/* Mobile: compact stacked card. Desktop: a proper 4-column row. */}
                <div className="sm:hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-muted">{arena.week}</span>
                    {arena.prizeStatus !== 'none' && (
                      <span className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${PRIZE_STATUS_STYLE[arena.prizeStatus]}`}>
                        {arena.prizeStatus}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="truncate font-medium text-ink">{arena.winner ?? 'No finishers'}</span>
                    <span className="text-xs text-muted">{arena.players} players</span>
                  </div>
                  {arena.prizeWinner && (
                    <p className="mt-1 text-xs text-muted">
                      ${arena.prizeAmount} to{' '}
                      {arena.prizeWinner === arena.winner ? 'the winner' : arena.prizeWinner}
                    </p>
                  )}
                </div>
                <div className="hidden sm:grid sm:grid-cols-4 sm:items-center sm:gap-2">
                  <span className="text-muted">{arena.week}</span>
                  <span className="truncate font-medium text-ink">{arena.winner ?? 'No finishers'}</span>
                  <span className="text-muted">{arena.players}</span>
                  {arena.prizeWinner ? (
                    <span className="flex items-center gap-2">
                      <span className="truncate text-ink">
                        ${arena.prizeAmount}
                        {arena.prizeWinner !== arena.winner && ` → ${arena.prizeWinner}`}
                      </span>
                      <span className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${PRIZE_STATUS_STYLE[arena.prizeStatus]}`}>
                        {arena.prizeStatus}
                      </span>
                    </span>
                  ) : (
                    <span className="text-xs text-muted">No eligible winner</span>
                  )}
                </div>
              </a>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-muted">
          &quot;Confirmed&quot; means the {PRIZE_PENDING_REVIEW_DAYS}-day review window has passed, not that payment was
          sent — payouts are handled manually. See{' '}
          <a href="/prize-terms" className="underline hover:text-ink">
            prize terms
          </a>
          .
        </p>
      </section>
    </div>
  )
}
