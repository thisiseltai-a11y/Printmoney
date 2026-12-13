'use client'

import { useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { SAMPLE_NEXT_ARENA } from '@/lib/sampleData'

function countdownParts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    d: Math.floor(total / 86400),
    h: Math.floor((total % 86400) / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  }
}

// Sample next-arena time/signup count — stand-ins until Step 2 (the weekly
// arena job) creates real, scheduled Lichess tournaments.
export default function NextArenaCard() {
  const target = SAMPLE_NEXT_ARENA.startsAt.getTime()
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const parts = countdownParts(now ? target - now : 0)
  const localLabel = SAMPLE_NEXT_ARENA.startsAt.toLocaleString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })

  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <div className="rounded-card border border-line bg-panel p-6 shadow-card sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-lime">Next arena</p>
        <h2 className="mt-1 font-grotesk text-2xl font-semibold text-ink sm:text-3xl">{localLabel}</h2>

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

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <Users className="h-4 w-4" />
            {SAMPLE_NEXT_ARENA.playersJoined} players joined
          </span>
          <a
            href={SAMPLE_NEXT_ARENA.joinUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded-sm bg-lime px-6 py-3 text-sm font-semibold text-bg transition hover:opacity-90"
          >
            Join on Lichess
          </a>
        </div>
      </div>
    </section>
  )
}
