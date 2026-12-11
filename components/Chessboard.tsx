'use client'

import { useEffect, useMemo, useState } from 'react'

type PieceType = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn'
type Color = 'w' | 'b'
type Piece = { id: string; type: PieceType; color: Color; square: string }

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

// Every piece shares the same body/base silhouette; only the "topper" changes.
// That shared base is what makes the set read as one family instead of six
// unrelated glyphs pulled from a font (the old pawn-looks-nothing-like-the-rest problem).
const BODY = 'M30,58 Q22,85 32,102 Q36,116 50,116 Q64,116 68,102 Q78,85 70,58 Z'
const BASE = { x: 18, y: 114, width: 64, height: 16, rx: 8 }

function Topper({ type }: { type: PieceType }) {
  switch (type) {
    case 'pawn':
      return <circle cx={50} cy={36} r={20} />
    case 'rook':
      return (
        <>
          <rect x={26} y={44} width={48} height={16} />
          <rect x={26} y={12} width={13} height={34} />
          <rect x={43.5} y={12} width={13} height={34} />
          <rect x={61} y={12} width={13} height={34} />
        </>
      )
    case 'bishop':
      return (
        <>
          <circle cx={50} cy={6} r={6} />
          <path d="M50,16 L70,52 Q50,64 30,52 Z" />
        </>
      )
    case 'knight':
      return <rect x={32} y={12} width={36} height={36} rx={7} transform="rotate(45 50 30)" />
    case 'queen':
      return (
        <>
          <rect x={26} y={36} width={48} height={16} />
          {[30, 40, 50, 60, 70].map((cx) => (
            <circle key={cx} cx={cx} cy={22} r={7} />
          ))}
        </>
      )
    case 'king':
      return (
        <>
          <rect x={28} y={38} width={44} height={16} />
          <rect x={44} y={6} width={12} height={26} rx={3} />
          <rect x={34} y={14} width={32} height={10} rx={3} />
        </>
      )
  }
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

// A short, well-known opening (Ruy Lopez) — scrolling down steps through it, scrolling back up reverses it.
const MOVES: { from: string; to: string }[] = [
  { from: 'e2', to: 'e4' },
  { from: 'e7', to: 'e5' },
  { from: 'g1', to: 'f3' },
  { from: 'b8', to: 'c6' },
  { from: 'f1', to: 'b5' },
  { from: 'g8', to: 'f6' },
]

// Pixels of scroll over which the whole sequence plays out.
const SCROLL_RANGE = 700

function applyMoves(initial: Piece[], moves: { from: string; to: string }[]): Piece[] {
  return moves.reduce((pieces, move) => {
    const moving = pieces.find((p) => p.square === move.from)
    if (!moving) return pieces
    return pieces.filter((p) => p.square !== move.to).map((p) => (p.id === moving.id ? { ...p, square: move.to } : p))
  }, initial)
}

export default function Chessboard({ className }: { className?: string }) {
  const initial = useMemo(initialPieces, [])
  const [progress, setProgress] = useState(0) // 0..MOVES.length, fractional

  useEffect(() => {
    let ticking = false

    function update() {
      ticking = false
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      const range = Math.max(1, Math.min(SCROLL_RANGE, maxScroll))
      const fraction = Math.min(1, Math.max(0, window.scrollY / range))
      setProgress(fraction * MOVES.length)
    }

    function onScroll() {
      if (!ticking) {
        ticking = true
        requestAnimationFrame(update)
      }
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const step = Math.min(MOVES.length, Math.floor(progress))
  const t = step < MOVES.length ? progress - step : 0
  const basePieces = useMemo(() => applyMoves(initial, MOVES.slice(0, step)), [initial, step])

  const positioned = basePieces.map((piece) => {
    if (step < MOVES.length && piece.square === MOVES[step].from) {
      const from = squareCoords(MOVES[step].from)
      const to = squareCoords(MOVES[step].to)
      return { ...piece, col: from.col + (to.col - from.col) * t, row: from.row + (to.row - from.row) * t }
    }
    const { col, row } = squareCoords(piece.square)
    return { ...piece, col, row }
  })

  return (
    <div
      className={`relative aspect-square select-none overflow-hidden rounded-card border border-line shadow-card ${className ?? ''}`}
    >
      <div className="absolute inset-0 grid grid-cols-8 grid-rows-8">
        {Array.from({ length: 64 }).map((_, i) => {
          const row = Math.floor(i / 8)
          const col = i % 8
          const light = (row + col) % 2 === 0
          return <div key={i} className={light ? 'bg-[#E7DCC2]' : 'bg-amber'} />
        })}
      </div>
      <div className="absolute inset-0">
        {positioned.map((piece) => {
          const fill = piece.color === 'w' ? '#FAF7EF' : '#17120D'
          const stroke = piece.color === 'w' ? '#17120D' : '#FAF7EF'
          return (
            <span
              key={piece.id}
              className="absolute flex items-center justify-center"
              style={{
                left: `${piece.col * 12.5}%`,
                top: `${piece.row * 12.5}%`,
                width: '12.5%',
                height: '12.5%',
              }}
            >
              <svg viewBox="0 0 100 140" className="h-full w-full overflow-visible">
                <g fill={stroke} transform="translate(50,70) scale(1.12) translate(-50,-70)">
                  <Topper type={piece.type} />
                  <path d={BODY} />
                  <rect {...BASE} />
                </g>
                <g fill={fill}>
                  <Topper type={piece.type} />
                  <path d={BODY} />
                  <rect {...BASE} />
                </g>
              </svg>
            </span>
          )
        })}
      </div>
    </div>
  )
}
