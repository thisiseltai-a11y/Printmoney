'use client'

import { useEffect, useState } from 'react'
import { Users } from 'lucide-react'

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
}

// Real data from lib/arena.ts (Step 2's weekly arena job) — `arena` is null
// until the cron job has created one (e.g. LICHESS_API_TOKEN isn't
// configured yet).
export default function NextArenaCard({ arena, nbPlayers, isLive }: NextArenaCardProps) {
  const target = arena ? new Date(arena.startsAt).getTime() : 0
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    if (!arena || isLive) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [arena, isLive])

  if (!arena) {
    return (
      <section className="mx-auto max-w-3xl px-6 py-10">
        <div className="rounded-card border border-line bg-panel p-6 text-center shadow-card sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-lime">Next arena</p>
          <p className="mt-2 text-ink">To be announced. Check back soon.</p>
        </div>
      </section>
    )
  }

  const parts = countdownParts(now ? target - now : 0)
  const localLabel = new Date(arena.startsAt).toLocaleString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  const joinUrl = `https://lichess.org/tournament/${arena.lichessId}`

  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <div className="rounded-card border border-line bg-panel p-6 shadow-card sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-lime">{isLive ? 'Live now' : 'Next arena'}</p>
        <h2 className="mt-1 font-grotesk text-2xl font-semibold text-ink sm:text-3xl">
          {isLive ? arena.name : localLabel}
        </h2>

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
            {nbPlayers} players joined
          </span>
          <a
            href={joinUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded-sm bg-lime px-6 py-3 text-sm font-semibold text-bg transition hover:opacity-90"
          >
            {isLive ? 'Join on Lichess' : 'Register on Lichess'}
          </a>
        </div>
      </div>
    </section>
  )
}
