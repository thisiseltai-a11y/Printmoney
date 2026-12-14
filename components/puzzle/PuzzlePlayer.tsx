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
  const [loadingNext, setLoadingNext] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current)
  }, [])

  async function loadNext() {
    setLoadingNext(true)
    setLoadError(false)
    try {
      const res = await fetch('/api/puzzle/next')
      if (!res.ok) throw new Error('bad response')
      const data = await res.json()
      setPuzzle({ id: data.id, fen: data.fen, solution: data.solution, rating: data.rating })
      setIsDaily(false)
    } catch {
      setLoadError(true)
    } finally {
      setLoadingNext(false)
    }
  }

  function scheduleNext() {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current)
    advanceTimerRef.current = setTimeout(loadNext, AUTO_ADVANCE_DELAY_MS)
  }

  // Reloading the page after already solving today's daily puzzle lands
  // straight in "solved" — move on to practice puzzles automatically here too.
  useEffect(() => {
    if (initialSolved) scheduleNext()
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
        onSolved={scheduleNext}
        onRevealed={scheduleNext}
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
