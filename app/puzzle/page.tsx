import type { Metadata } from 'next'
import PuzzlePlayer from '@/components/puzzle/PuzzlePlayer'
import NextArenaCard from '@/components/home/NextArenaCard'
import { getCurrentPlayer } from '@/lib/session'
import { hasSolvedToday, getPuzzleStreak } from '@/lib/puzzleProgress'
import { getDailyPuzzle } from '@/lib/dailyPuzzle'
import { getArenaCardData } from '@/lib/arena'

export const metadata: Metadata = { title: 'Daily puzzle: Rokade' }

export default async function PuzzlePage() {
  const [puzzle, player, arenaCard] = await Promise.all([getDailyPuzzle(), getCurrentPlayer(), getArenaCardData()])
  const [initialSolved, initialStreak] = player
    ? await Promise.all([hasSolvedToday(player.id), getPuzzleStreak(player.id)])
    : [false, 0]

  return (
    <div>
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <h1 className="font-grotesk text-3xl font-semibold text-ink">Daily puzzle</h1>
        <p className="mt-1 text-sm text-muted">
          A new puzzle from Lichess every day. Find the best move for the side to move, then keep going with as many
          more as you like.
        </p>

        {puzzle ? (
          <div className="mt-6 rounded-card border border-line bg-panel p-4 sm:p-6">
            <PuzzlePlayer
              fen={puzzle.fen}
              solution={puzzle.solution}
              rating={puzzle.rating}
              puzzleId={puzzle.id}
              loggedIn={!!player}
              initialSolved={initialSolved}
              initialStreak={initialStreak}
            />
          </div>
        ) : (
          <p className="mt-6 text-sm text-muted">Couldn&apos;t load today&apos;s puzzle. Try again in a bit.</p>
        )}
      </div>

      {/* Always visible, not gated behind solving — someone arriving straight from a
          puzzle ad should see a path to the arena even if they never finish the puzzle. */}
      <NextArenaCard {...arenaCard} />
    </div>
  )
}
