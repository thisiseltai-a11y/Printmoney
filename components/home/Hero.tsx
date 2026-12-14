import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import type { Player } from '@/lib/session'
import HeroPattern from './HeroPattern'
import { PRIZE_AMOUNT_USD } from '@/config/site'

export default function Hero({ player }: { player: Player | null }) {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="ambient-glow-lime" />
      <HeroPattern />
      <div className="relative mx-auto max-w-3xl px-6 py-20 text-center sm:py-28">
        <h1 className="font-grotesk text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-6xl">
          Free weekly chess tournament. <span className="text-lime">Win ${PRIZE_AMOUNT_USD}.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
          Play on Lichess. Climb the leaderboard. Bring your team.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          {player ? (
            <Link
              href="/arena"
              className="flex items-center gap-2 rounded-sm bg-lime px-7 py-4 font-semibold text-bg shadow-lime transition hover:opacity-90 active:scale-[0.98]"
            >
              Join this week&apos;s arena
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <a
              href="/api/auth/lichess/login"
              className="flex items-center gap-2 rounded-sm bg-lime px-7 py-4 font-semibold text-bg shadow-lime transition hover:opacity-90 active:scale-[0.98]"
            >
              Log in with Lichess
              <ArrowRight className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    </section>
  )
}
