'use client'

import { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import type { Config } from '@lichess-org/chessground/config'
import type { Key, Dests } from '@lichess-org/chessground/types'
import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'

type Status = 'playing' | 'wrong' | 'solved' | 'revealed'

interface PuzzleBoardProps {
  fen: string
  solution: string[]
  rating: number
  puzzleId: string
  loggedIn: boolean
  initialSolved: boolean
  initialStreak: number
  // false for a practice puzzle loaded via "Next puzzle" — only the daily
  // puzzle counts toward the solve streak, and gets the "come back
  // tomorrow" messaging.
  isDaily?: boolean
  // The player's real Lichess puzzle rating, once known (after the first
  // personalized fetch) — null for logged-out players, or until then.
  yourRating?: number | null
  onSolved?: () => void
  onRevealed?: () => void
}

function toDests(chess: Chess): Dests {
  const dests: Dests = new Map()
  for (const move of chess.moves({ verbose: true })) {
    const list = dests.get(move.from as Key) ?? []
    list.push(move.to as Key)
    dests.set(move.from as Key, list)
  }
  return dests
}

function splitUci(uci: string): { from: Key; to: Key; promotion?: string } {
  return { from: uci.slice(0, 2) as Key, to: uci.slice(2, 4) as Key, promotion: uci.length > 4 ? uci[4] : undefined }
}

// chess.js rejects a move object that carries a `promotion` key unless the
// move actually is a promotion — so build the object conditionally instead
// of always passing one.
function playOnChess(chess: Chess, from: Key, to: Key, promotion?: string) {
  chess.move(promotion ? { from, to, promotion } : { from, to })
}

export default function PuzzleBoard({
  fen,
  solution,
  rating,
  puzzleId,
  loggedIn,
  initialSolved,
  initialStreak,
  isDaily = true,
  yourRating = null,
  onSolved,
  onRevealed,
}: PuzzleBoardProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const cgRef = useRef<Api | null>(null)
  const chessRef = useRef<Chess>()
  if (!chessRef.current) chessRef.current = new Chess(fen)
  const indexRef = useRef(0)
  const statusRef = useRef<Status>(initialSolved ? 'solved' : 'playing')

  const [status, setStatus] = useState<Status>(statusRef.current)
  const [shake, setShake] = useState(false)
  const [streak, setStreak] = useState(initialStreak)

  function setStatusBoth(next: Status) {
    statusRef.current = next
    setStatus(next)
  }

  function syncBoard() {
    const chess = chessRef.current!
    cgRef.current?.set({
      fen: chess.fen(),
      turnColor: chess.turn() === 'w' ? 'white' : 'black',
      check: chess.inCheck(),
    })
  }

  function lockBoard() {
    cgRef.current?.set({ movable: { dests: new Map() } })
  }

  function unlockBoard() {
    const chess = chessRef.current!
    cgRef.current?.set({ movable: { dests: toDests(chess) } })
  }

  function finishSolved() {
    setStatusBoth('solved')
    lockBoard()
    if (isDaily && loggedIn && !initialSolved) {
      fetch('/api/puzzle/solve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ puzzleId }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (typeof data?.streak === 'number') setStreak(data.streak)
        })
        .catch(() => {})
    }
    onSolved?.()
  }

  function playAutoReply() {
    const { from, to, promotion } = splitUci(solution[indexRef.current])
    playOnChess(chessRef.current!, from, to, promotion)
    cgRef.current?.move(from, to)
    syncBoard()
    indexRef.current += 1
    if (indexRef.current >= solution.length) finishSolved()
    else unlockBoard()
  }

  function onUserMove(orig: Key, dest: Key) {
    if (statusRef.current !== 'playing') return
    const expected = solution[indexRef.current]
    const matches = expected && expected.slice(0, 4) === `${orig}${dest}`

    if (!matches) {
      // Chessground itself already auto-flipped its internal turnColor when it
      // accepted this (otherwise-legal) move, before we got a chance to reject
      // it — so the revert must also restore turnColor (via syncBoard), not
      // just the pieces, or movable.color stays desynced from turnColor and
      // chessground silently treats all further clicks as premoves instead of
      // immediate moves.
      lockBoard()
      syncBoard()
      setShake(true)
      setStatusBoth('wrong')
      setTimeout(() => {
        setShake(false)
        setStatusBoth('playing')
        unlockBoard()
      }, 650)
      return
    }

    const promotion = expected.length > 4 ? expected[4] : undefined
    playOnChess(chessRef.current!, orig, dest, promotion)
    syncBoard()
    indexRef.current += 1

    if (indexRef.current >= solution.length) {
      finishSolved()
      return
    }
    lockBoard()
    setTimeout(playAutoReply, 400)
  }

  function showSolution() {
    if (statusRef.current === 'solved' || statusRef.current === 'revealed') return
    setStatusBoth('revealed')
    lockBoard()
    const playNext = () => {
      if (indexRef.current >= solution.length) {
        onRevealed?.()
        return
      }
      const { from, to, promotion } = splitUci(solution[indexRef.current])
      playOnChess(chessRef.current!, from, to, promotion)
      cgRef.current?.move(from, to)
      syncBoard()
      indexRef.current += 1
      setTimeout(playNext, 500)
    }
    setTimeout(playNext, 300)
  }

  useEffect(() => {
    if (!wrapRef.current) return
    const chess = chessRef.current!
    const orientation = chess.turn() === 'w' ? 'white' : 'black'

    const config: Config = {
      fen: chess.fen(),
      orientation,
      turnColor: orientation,
      check: chess.inCheck(),
      highlight: { lastMove: true, check: true },
      animation: { enabled: true, duration: 200 },
      movable: {
        free: false,
        color: orientation,
        dests: statusRef.current === 'playing' ? toDests(chess) : new Map(),
        events: { after: onUserMove },
      },
    }
    const cg = Chessground(wrapRef.current, config)
    cgRef.current = cg
    return () => cg.destroy()
    // Mounted once per puzzle instance — onUserMove/syncBoard close over refs,
    // not state, so they stay correct without re-running this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div>
      {/* chessground adds its own "cg-wrap" class to the ref'd element imperatively,
          outside React's awareness — if React ever rewrites that element's className
          (e.g. to toggle the shake class), it silently wipes "cg-wrap" and breaks the
          piece/board CSS. So the shake class lives on this outer, React-owned div, and
          the inner ref'd div's className is a static string React never needs to touch. */}
      <div
        className={`mx-auto w-full sm:max-w-xl ${shake ? 'puzzle-shake' : ''}`}
        style={{ aspectRatio: '1 / 1' }}
      >
        <div ref={wrapRef} className="puzzle-board-wrap h-full w-full" />
      </div>

      <div className="mt-5 text-center">
        <p className="text-sm text-muted">
          Puzzle rating {rating}
          {yourRating != null && <> · Your rating {yourRating}</>}
        </p>

        {status === 'playing' && <p className="mt-1 text-ink">Find the best move for the side to move.</p>}

        {status === 'wrong' && <p className="mt-1 font-semibold text-red-400">Not quite, try again.</p>}

        {status === 'revealed' && <p className="mt-1 text-ink">Solution shown.</p>}

        {status === 'solved' && (
          <div className="mt-1">
            <p className="font-grotesk text-xl font-bold text-lime">Good job!</p>
            {isDaily &&
              (loggedIn ? (
                streak > 1 && <p className="mt-2 text-sm font-semibold text-lime">{streak}-day solve streak</p>
              ) : (
                <p className="mt-2 text-xs text-muted">Log in with Lichess to save your streak.</p>
              ))}
            {isDaily && (
              <p className="mt-3 text-sm">
                <a href="/arena" className="font-semibold text-lime hover:underline">
                  This week&apos;s arena →
                </a>
              </p>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          {status !== 'solved' && status !== 'revealed' && (
            <button
              type="button"
              onClick={showSolution}
              className="rounded-sm border border-line px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-lime hover:text-lime"
            >
              Show solution
            </button>
          )}
          <span className="text-xs text-muted">Puzzle from Lichess</span>
        </div>
      </div>
    </div>
  )
}
