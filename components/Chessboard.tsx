'use client'

import { useEffect, useMemo, useState } from 'react'

type PieceType = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn'
type Color = 'w' | 'b'
type Piece = { id: string; type: PieceType; color: Color; square: string }

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

const GLYPH: Record<PieceType, string> = {
  king: '♚',
  queen: '♛',
  rook: '♜',
  bishop: '♝',
  knight: '♞',
  pawn: '♟',
}

const BACK_RANK: PieceType[] = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook']

function squareCoords(square: string) {
  const col = FILES.indexOf(square[0])
  const row = 8 - parseInt(square[1], 10)
  return { col, row }
}

function initialPieces(): Piece[] {
  const pieces: Piece[] = []
  FILES.forEach((file, i) => {
    pieces.push({ id: `w-pawn-${file}`, type: 'pawn', color: 'w', square: `${file}2` })
    pieces.push({ id: `b-pawn-${file}`, type: 'pawn', color: 'b', square: `${file}7` })
    pieces.push({ id: `w-${BACK_RANK[i]}-${file}`, type: BACK_RANK[i], color: 'w', square: `${file}1` })
    pieces.push({ id: `b-${BACK_RANK[i]}-${file}`, type: BACK_RANK[i], color: 'b', square: `${file}8` })
  })
  return pieces
}

// A short, well-known opening (Ruy Lopez) — just enough to feel alive, then it resets and replays.
const MOVES: { from: string; to: string }[] = [
  { from: 'e2', to: 'e4' },
  { from: 'e7', to: 'e5' },
  { from: 'g1', to: 'f3' },
  { from: 'b8', to: 'c6' },
  { from: 'f1', to: 'b5' },
  { from: 'g8', to: 'f6' },
]

export default function Chessboard({ className }: { className?: string }) {
  const initial = useMemo(initialPieces, [])
  const [pieces, setPieces] = useState<Piece[]>(initial)
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    const delay = step === 0 ? 2600 : step >= MOVES.length ? 2200 : 1300
    const timer = setTimeout(() => {
      if (step >= MOVES.length) {
        setPieces(initial)
        setStep(0)
        return
      }
      const move = MOVES[step]
      setPieces((prev) => {
        const moving = prev.find((p) => p.square === move.from)
        if (!moving) return prev
        return prev.filter((p) => p.square !== move.to).map((p) => (p.id === moving.id ? { ...p, square: move.to } : p))
      })
      setStep((s) => s + 1)
    }, delay)
    return () => clearTimeout(timer)
  }, [step, initial])

  return (
    <div
      className={`relative aspect-square select-none overflow-hidden rounded-card border border-line shadow-card ${className ?? ''}`}
    >
      <div className="absolute inset-0 grid grid-cols-8 grid-rows-8">
        {Array.from({ length: 64 }).map((_, i) => {
          const row = Math.floor(i / 8)
          const col = i % 8
          const light = (row + col) % 2 === 0
          return <div key={i} className={light ? 'bg-panel' : 'bg-[rgba(232,163,61,0.14)]'} />
        })}
      </div>
      <div className="absolute inset-0">
        {pieces.map((piece) => {
          const { col, row } = squareCoords(piece.square)
          return (
            <span
              key={piece.id}
              className={`absolute flex items-center justify-center leading-none transition-[left,top] duration-500 ease-in-out ${
                piece.color === 'w' ? 'text-ink' : 'text-amber'
              }`}
              style={{
                left: `${col * 12.5}%`,
                top: `${row * 12.5}%`,
                width: '12.5%',
                height: '12.5%',
                fontSize: 'min(6.2vw, 1.9rem)',
              }}
            >
              {GLYPH[piece.type]}
            </span>
          )
        })}
      </div>
    </div>
  )
}
