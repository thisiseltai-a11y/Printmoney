import Link from 'next/link'
import MiniBoard from '@/components/ui/MiniBoard'
import { getCurrentPlayer } from '@/lib/session'
import { hasSolvedToday, getPuzzleStreak } from '@/lib/puzzleProgress'
import { getDailyPuzzle } from '@/lib/dailyPuzzle'

// A small static preview on the homepage, same pattern as
// LeaderboardPreview/TeamsPreview (board + status, full interactive
// experience lives on its own /puzzle page since the board needs more
// room than a homepage card can give it).
export default async function DailyPuzzle() {
  const puzzle = await getDailyPuzzle()
  if (!puzzle) return null

  const player = await getCurrentPlayer()
  const [solved, streak] = player
    ? await Promise.all([hasSolvedToday(player.id), getPuzzleStreak(player.id)])
    : [false, 0]

  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <div className="flex items-center justify-between">
        <h2 className="font-grotesk text-2xl font-semibold text-ink">Daily puzzle</h2>
        <Link href="/puzzle" className="text-sm font-medium text-lime hover:opacity-80">
          Play puzzle →
        </Link>
      </div>
      <Link href="/puzzle" className="card-lift mt-5 flex items-center gap-5 rounded-card border border-line bg-panel p-4">
        <MiniBoard fen={puzzle.fen} className="w-28 shrink-0 sm:w-36" />
        <div>
          <p className="font-grotesk font-semibold text-ink">
            {solved ? <span className="text-lime">Solved today</span> : `Rating ${puzzle.rating}`}
          </p>
          <p className="mt-1 text-sm text-muted">
            {solved ? (streak > 1 ? `${streak}-day streak` : 'Come back tomorrow for a new one.') : 'Find the best move for the side to move.'}
          </p>
        </div>
      </Link>
    </section>
  )
}
