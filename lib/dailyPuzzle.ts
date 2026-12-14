export interface DailyPuzzleData {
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
export async function getDailyPuzzle(): Promise<DailyPuzzleData | null> {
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

// A random puzzle, for endless practice after the daily one (the "Next
// puzzle" button on /puzzle). Same public, unauthenticated Lichess endpoint,
// but a different puzzle every call, so it's never cached.
export async function getNextPuzzle(): Promise<DailyPuzzleData | null> {
  try {
    const res = await fetch('https://lichess.org/api/puzzle/next', {
      headers: { 'User-Agent': 'Rokade (rokadechess.com)' },
      cache: 'no-store',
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
