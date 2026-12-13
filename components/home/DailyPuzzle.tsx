import MiniBoard from '@/components/ui/MiniBoard'

interface DailyPuzzleData {
  id: string
  fen: string
  rating: number
}

// Real, live data — Lichess's puzzle-of-the-day endpoint is public and
// unauthenticated, so this needs no DB storage (unlike Arena/Leaderboard/
// Teams below, which are still sample data pending Steps 2-4).
async function getDailyPuzzle(): Promise<DailyPuzzleData | null> {
  try {
    const res = await fetch('https://lichess.org/api/puzzle/daily', {
      headers: { 'User-Agent': 'Rokade (rokadechess.com)' },
      next: { revalidate: 3600 },
    })
    if (!res.ok) return null
    const data = await res.json()
    return { id: data.puzzle.id, fen: data.puzzle.fen, rating: data.puzzle.rating }
  } catch {
    return null
  }
}

export default async function DailyPuzzle() {
  const puzzle = await getDailyPuzzle()
  if (!puzzle) return null

  return (
    <section className="mx-auto max-w-3xl px-6 py-10">
      <h2 className="font-grotesk text-2xl font-semibold text-ink">Daily puzzle</h2>
      <div className="mt-5 flex flex-col items-center gap-6 rounded-card border border-line bg-panel p-6 sm:flex-row sm:items-center">
        <MiniBoard fen={puzzle.fen} className="w-full max-w-[220px] shrink-0" />
        <div className="text-center sm:text-left">
          <p className="text-sm text-muted">Puzzle rating {puzzle.rating}</p>
          <p className="mt-1 text-ink">Find the best move in today&apos;s position.</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
            <a
              href={`https://lichess.org/training/${puzzle.id}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-sm bg-lime px-6 py-3 text-sm font-semibold text-bg transition hover:opacity-90"
            >
              Solve it
            </a>
            <span className="text-xs text-muted">New puzzle tomorrow</span>
          </div>
        </div>
      </div>
    </section>
  )
}
