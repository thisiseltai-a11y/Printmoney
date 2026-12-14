'use client'

import { useState } from 'react'
import PuzzleBoard from './PuzzleBoard'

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
  const [canLoadNext, setCanLoadNext] = useState(initialSolved)
  const [loadingNext, setLoadingNext] = useState(false)
  const [loadError, setLoadError] = useState(false)

  async function loadNext() {
    setLoadingNext(true)
    setLoadError(false)
    try {
      const res = await fetch('/api/puzzle/next')
      if (!res.ok) throw new Error('bad response')
      const data = await res.json()
      setPuzzle({ id: data.id, fen: data.fen, solution: data.solution, rating: data.rating })
      setIsDaily(false)
      setCanLoadNext(false)
    } catch {
      setLoadError(true)
    } finally {
      setLoadingNext(false)
    }
  }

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
        onSolved={() => setCanLoadNext(true)}
        onRevealed={() => setCanLoadNext(true)}
      />

      {canLoadNext && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={loadNext}
            disabled={loadingNext}
            className="rounded-sm bg-lime px-5 py-2.5 text-sm font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
          >
            {loadingNext ? 'Loading…' : 'Next puzzle →'}
          </button>
          {loadError && <p className="mt-2 text-xs text-red-400">Couldn&apos;t load a new puzzle. Try again.</p>}
        </div>
      )}
    </div>
  )
}
