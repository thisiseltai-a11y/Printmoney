'use client'

import { useEffect, useRef, useState } from 'react'
import PuzzleBoard from './PuzzleBoard'

// How long to let "Good job!" (or "Solution shown.") sit on screen before
// automatically pulling in the next puzzle.
const AUTO_ADVANCE_DELAY_MS = 1400

interface Puzzle {
  id: string
  fen: string
  solution: string[]
  rating: number
}

interface PuzzlePlayerProps {
  fen: string
  solution: string[]
  rating: number
  puzzleId: string
  loggedIn: boolean
  initialSolved: boolean
  initialStreak: number
}

// Shows the daily puzzle first, then lets you keep going — "Next puzzle"
// fetches a random one from Lichess for endless practice. Only the daily
// puzzle counts toward the solve streak (see PuzzleBoard's isDaily prop).
export default function PuzzlePlayer({
  fen,
  solution,
  rating,
  puzzleId,
  loggedIn,
  initialSolved,
  initialStreak,
}: PuzzlePlayerProps) {
  const [puzzle, setPuzzle] = useState<Puzzle>({ id: puzzleId, fen, solution, rating })
  const [isDaily, setIsDaily] = useState(true)
  const [yourRating, setYourRating] = useState<number | null>(null)
  const [loadingNext, setLoadingNext] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // The outcome of the puzzle currently on screen, reported to Lichess (for a
  // personalized rating update) the moment we fetch the next one. Only ever
  // set for a practice puzzle — its id came from Lichess's own personalized
  // queue (api/puzzle/batch/mix), so Lichess recognizes it as one it issued.
  // The daily puzzle's id comes from a separate, unauthenticated endpoint
  // (api/puzzle/daily) that has nothing to do with that queue, so its result
  // is never submitted there — the first practice fetch is a clean, resultless
  // GET instead. (Its solve is already tracked by Rokade's own streak system.)
  const pendingResultRef = useRef<{ id: string; win: boolean } | null>(null)

  useEffect(() => () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current)
  }, [])

  async function loadNext() {
    setLoadingNext(true)
    setLoadError(false)
    try {
      const res = await fetch('/api/puzzle/next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          pendingResultRef.current ? { previousPuzzleId: pendingResultRef.current.id, win: pendingResultRef.current.win } : {}
        ),
      })
      if (!res.ok) throw new Error('bad response')
      const data = await res.json()
      setPuzzle({ id: data.id, fen: data.fen, solution: data.solution, rating: data.rating })
      setIsDaily(false)
      if (typeof data.yourRating === 'number') setYourRating(data.yourRating)
    } catch {
      setLoadError(true)
    } finally {
      setLoadingNext(false)
    }
  }

  function scheduleNext(win: boolean) {
    if (!isDaily) pendingResultRef.current = { id: puzzle.id, win }
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current)
    advanceTimerRef.current = setTimeout(loadNext, AUTO_ADVANCE_DELAY_MS)
  }

  // Reloading the page after already solving today's daily puzzle lands
  // straight in "solved" — move on to practice puzzles automatically here too.
  useEffect(() => {
    if (initialSolved) scheduleNext(true)
    // Only ever relevant for the very first puzzle shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div>
      <PuzzleBoard
        key={puzzle.id}
        fen={puzzle.fen}
        solution={puzzle.solution}
        rating={puzzle.rating}
        puzzleId={puzzle.id}
        loggedIn={loggedIn}
        initialSolved={isDaily ? initialSolved : false}
        initialStreak={initialStreak}
        isDaily={isDaily}
        yourRating={yourRating}
        onSolved={() => scheduleNext(true)}
        onRevealed={() => scheduleNext(false)}
      />

      {loadingNext && <p className="mt-4 text-center text-xs text-muted">Loading next puzzle…</p>}
      {loadError && (
        <div className="mt-4 text-center">
          <p className="text-xs text-red-400">Couldn&apos;t load a new puzzle.</p>
          <button
            type="button"
            onClick={loadNext}
            className="mt-2 rounded-sm border border-line px-4 py-2 text-xs font-semibold text-ink transition hover:border-lime hover:text-lime"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  )
}
