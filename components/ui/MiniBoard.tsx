// Static (non-interactive) board rendered from a FEN string — used for the
// daily puzzle preview. No move validation; "Solve it" links out to Lichess.
type PieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p'
type Color = 'w' | 'b'

const GLYPH: Record<PieceType, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const FILES = 'abcdefgh'

// Classic wood-tone board colors — a chess-board convention kept independent
// of the site's lime brand accent.
const LIGHT_SQUARE = '#E7DCC2'
const DARK_SQUARE = '#C98A3D'

function parseFen(fen: string): Map<string, { type: PieceType; color: Color }> {
  const board = new Map<string, { type: PieceType; color: Color }>()
  const placement = fen.split(' ')[0]
  placement.split('/').forEach((rankStr, rankIndex) => {
    const rank = 8 - rankIndex
    let file = 0
    for (const ch of rankStr) {
      if (/\d/.test(ch)) {
        file += parseInt(ch, 10)
      } else {
        const color: Color = ch === ch.toUpperCase() ? 'w' : 'b'
        board.set(`${FILES[file]}${rank}`, { type: ch.toLowerCase() as PieceType, color })
        file += 1
      }
    }
  })
  return board
}

export default function MiniBoard({ fen, className }: { fen: string; className?: string }) {
  const board = parseFen(fen)

  return (
    <div
      className={`relative aspect-square select-none overflow-hidden rounded-card border border-line shadow-card ${className ?? ''}`}
      style={{ containerType: 'inline-size' }}
    >
      <div className="grid h-full w-full grid-cols-8 grid-rows-8">
        {Array.from({ length: 64 }).map((_, i) => {
          const row = Math.floor(i / 8)
          const col = i % 8
          const light = (row + col) % 2 === 0
          const square = `${FILES[col]}${8 - row}`
          const piece = board.get(square)
          return (
            <div
              key={square}
              className="flex items-center justify-center"
              style={{ backgroundColor: light ? LIGHT_SQUARE : DARK_SQUARE }}
            >
              {piece && (
                <span
                  style={{
                    // Sized off the board's own width (container query units), not
                    // the viewport — this board can render much smaller than the
                    // viewport (e.g. the homepage preview card), and vw units made
                    // pieces oversized and clipped by the rounded corners there.
                    fontSize: 'min(9cqw, 1.8rem)',
                    lineHeight: 1,
                    color: piece.color === 'w' ? '#FAF7EF' : '#17120D',
                    textShadow:
                      piece.color === 'w'
                        ? '0 0 1px rgba(23,18,13,0.8), 0 0 3px rgba(23,18,13,0.6)'
                        : '0 0 1px rgba(250,247,239,0.8), 0 0 3px rgba(250,247,239,0.6)',
                  }}
                >
                  {GLYPH[piece.type]}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
