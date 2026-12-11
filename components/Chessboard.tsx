'use client'

import { useEffect, useMemo, useState } from 'react'

type PieceType = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn'
type Color = 'w' | 'b'
type Piece = { id: string; type: PieceType; color: Color; square: string }

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

// Classic Staunton-style silhouettes, each its own shape so they actually
// read as a rook/knight/bishop/etc. — every piece still sits on the same
// base/collar so the set reads as one family.
const BASE = { x: 20, y: 120, width: 60, height: 14, rx: 6 }
const COLLAR = { x: 28, y: 106, width: 44, height: 10, rx: 5 }
const CONE = 'M30,106 C26,90 32,78 40,72 C34,64 36,54 44,48 L56,48 C64,54 66,64 60,72 C68,78 74,90 70,106 Z'

function PieceShape({ type }: { type: PieceType }) {
  switch (type) {
    case 'pawn':
      return (
        <>
          <circle cx={50} cy={36} r={15} />
          <path d="M36,106 C32,90 36,78 44,70 C39,65 39,56 50,53 C61,56 61,65 56,70 C64,78 68,90 64,106 Z" />
        </>
      )
    case 'rook':
      return (
        <>
          <rect x={32} y={56} width={36} height={50} />
          <rect x={28} y={20} width={44} height={38} />
          <rect x={28} y={10} width={10} height={14} />
          <rect x={45} y={10} width={10} height={14} />
          <rect x={62} y={10} width={10} height={14} />
        </>
      )
    case 'knight':
      return (
        <path d="M36,106 C32,96 34,88 39,84 C35,78 35,68 41,62 C38,55 40,46 48,42 C46,35 50,27 58,24 C56,18 60,12 68,12 C75,12 76,18 71,21 C76,23 79,29 75,34 C80,35 82,41 78,45 C73,43 68,44 65,48 C69,52 68,58 62,59 C64,64 61,69 55,69 C58,76 57,84 60,90 C58,96 60,101 62,106 Z" />
      )
    case 'bishop':
      return (
        <>
          <circle cx={50} cy={16} r={6} />
          <path d="M50,24 C60,24 63,36 57,46 C62,51 64,58 60,64 C54,60 46,60 40,64 C36,58 38,51 43,46 C37,36 40,24 50,24 Z" />
          <path d="M34,106 C30,92 35,80 43,74 C50,78 50,78 57,74 C65,80 70,92 66,106 Z" />
        </>
      )
    case 'queen':
      return (
        <>
          <path d="M28,48 L34,24 L42,40 L50,20 L58,40 L66,24 L72,48 Z" />
          {[34, 50, 66].map((cx) => (
            <circle key={cx} cx={cx} cy={22} r={5} />
          ))}
          <path d={CONE} />
        </>
      )
    case 'king':
      return (
        <>
          <rect x={46} y={6} width={8} height={24} rx={2} />
          <rect x={37} y={14} width={26} height={8} rx={2} />
          <rect x={30} y={38} width={40} height={10} rx={3} />
          <path d={CONE} />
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
                <g fill={stroke} transform="translate(50,70) scale(1.1) translate(-50,-70)">
                  <PieceShape type={piece.type} />
                  <rect {...COLLAR} />
                  <rect {...BASE} />
                </g>
                <g fill={fill}>
                  <PieceShape type={piece.type} />
                  <rect {...COLLAR} />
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
