import PuzzleBoard from '@/components/puzzle/PuzzleBoard'
import { getCurrentPlayer } from '@/lib/session'
import { hasSolvedToday, getPuzzleStreak } from '@/lib/puzzleProgress'

interface DailyPuzzleData {
  id: string
  fen: string
  solution: string[]
  rating: number
}

// Real, live data — Lichess's puzzle-of-the-day endpoint is public and
// unauthenticated, so this needs no DB storage of its own (unlike
// Arena/Leaderboard/Teams, which are still sample data pending Steps 2-4).
// Cached 24h server-side (Next's data cache) instead of re-fetching Lichess
// on every page load — not calendar-aligned to Lichess's own rotation, which
// is an acceptable trade-off for a simple "refresh about once a day."
async function getDailyPuzzle(): Promise<DailyPuzzleData | null> {
  try {
    const res = await fetch('https://lichess.org/api/puzzle/daily', {
      headers: { 'User-Agent': 'Rokade (rokadechess.com)' },
      next: { revalidate: 86400 },
    })
    if (!res.ok) return null
    const data = await res.json()
    return {
      id: data.puzzle.id,
      fen: data.puzzle.fen,
      solution: data.puzzle.solution,
      rating: data.puzzle.rating,
    }
  } catch {
    return null
  }
}

export default async function DailyPuzzle() {
  const puzzle = await getDailyPuzzle()
  if (!puzzle) return null

  const player = await getCurrentPlayer()
  const [initialSolved, initialStreak] = player
    ? await Promise.all([hasSolvedToday(player.id), getPuzzleStreak(player.id)])
    : [false, 0]

  return (
    <section className="mx-auto max-w-xl px-6 py-10">
      <h2 className="font-grotesk text-2xl font-semibold text-ink">Daily puzzle</h2>
      <div className="mt-5 rounded-card border border-line bg-panel p-6">
        <PuzzleBoard
          key={puzzle.id}
          fen={puzzle.fen}
          solution={puzzle.solution}
          rating={puzzle.rating}
          puzzleId={puzzle.id}
          loggedIn={!!player}
          initialSolved={initialSolved}
          initialStreak={initialStreak}
        />
      </div>
    </section>
  )
}
