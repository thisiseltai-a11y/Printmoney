'use client'

import { useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { ARENA_CLOCK_TIME_MINUTES, ARENA_CLOCK_INCREMENT_SECONDS } from '@/config/site'

function countdownParts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    d: Math.floor(total / 86400),
    h: Math.floor((total % 86400) / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  }
}

interface NextArenaCardProps {
  arena: { lichessId: string; name: string; startsAt: string } | null
  nbPlayers: number
  isLive: boolean
  // The next occurrence of the recurring weekly slot (config/site.ts),
  // computed independent of the DB. Used as the countdown target whenever
  // `arena` is null, so the card always shows a real date instead of a
  // dead-end "check back soon".
  nextScheduledAt: string
}

export default function NextArenaCard({ arena, nbPlayers, isLive, nextScheduledAt }: NextArenaCardProps) {
  const confirmed = !!arena
  const target = new Date(arena ? arena.startsAt : nextScheduledAt).getTime()
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    if (isLive) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [isLive])

  const parts = countdownParts(now ? target - now : 0)
  const localLabel = new Date(target).toLocaleString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  const heading = isLive && arena ? arena.name : localLabel
  const joinUrl = arena ? `https://lichess.org/tournament/${arena.lichessId}` : null
  const clockLabel = `${ARENA_CLOCK_TIME_MINUTES}+${ARENA_CLOCK_INCREMENT_SECONDS} blitz`

  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <div className="rounded-card border border-line bg-panel p-6 text-center shadow-card sm:p-8 sm:text-left">
        <p className="text-xs font-semibold uppercase tracking-wider text-lime">
          {isLive ? 'Live now' : confirmed ? 'Next arena' : 'Next arena · scheduled'}
        </p>
        <h2 className="mt-1 font-grotesk text-2xl font-semibold text-ink sm:text-3xl">{heading}</h2>
        {!confirmed && (
          <p className="mt-1 text-sm text-muted">Registration link goes up shortly before start.</p>
        )}

        {!isLive && (
          <div className="mt-5 flex justify-center gap-3 sm:justify-start" suppressHydrationWarning>
            {now !== null &&
              (
                [
                  ['days', parts.d],
                  ['hrs', parts.h],
                  ['min', parts.m],
                  ['sec', parts.s],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="w-16 rounded-sm bg-raised py-2 text-center">
                  <div className="font-grotesk text-xl font-bold text-lime sm:text-2xl">
                    {String(value).padStart(2, '0')}
                  </div>
                  <div className="text-[10px] uppercase tracking-wide text-muted">{label}</div>
                </div>
              ))}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <Users className="h-4 w-4" />
            {confirmed ? `${nbPlayers} players joined` : clockLabel}
          </span>
          {joinUrl && (
            <a
              href={joinUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-sm bg-lime px-6 py-3 text-sm font-semibold text-bg transition hover:opacity-90"
            >
              {isLive ? 'Join on Lichess' : 'Register on Lichess'}
            </a>
          )}
        </div>
      </div>
    </section>
  )
}
